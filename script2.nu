# -----------------------------
# CONFIG
# -----------------------------

const INSTITUTE = [
    baden-wuerttemberg
    bayern
    berlin
    brandenburg
    bremen
    hamburg
    hessen
    mecklenburg-vorpommern
    niedersachsen
    nrw
    rheinland-pfalz
    saarland
    sachsen
    sachsen-anhalt
    schleswig-holstein
    thueringen
]

const PARTY_ALIASES = {
    CDU: 'CDU/CSU'
    CSU: 'CDU/CSU'
    'GRÜNEN': 'GRÜNE'
    GAL: 'GRÜNE'
    'BVB/FW': 'FW'
    'BIW/BD': 'BD'
    BIW: 'BD'
    PP: 'PIRATEN'
    PIR: 'PIRATEN'
    'Sonst.': 'Sonstige'
    Son: 'Sonstige'
}

const PARTY_HEADER_NAMES = [
    'CDU/CSU'
    'SPD'
    'GRÜNE'
    'FDP'
    'LINKE'
    'FW'
    'AfD'
    'BSW'
    'Sonstige'
    'PIRATEN'
    'SSW'
    'BD'
    'NPD'
]

const META_COLS = [
    Institut
    Auftraggeber
    Befragte
    Datum
    Zeitraum
]

# -----------------------------
# HELPERS
# -----------------------------

def clean-cell []: any -> string {
    let nbsp = (char --unicode 'a0')

    $in
    | into string
    | str replace --all $nbsp ' '
    | str replace --all --regex '(?i)&(?:nbsp|#160|#x0?a0);' ' '
    | str replace --all --regex '(?i)&bull;' '•'
    | str replace --all '&ndash;' '–'
    | str replace --all '&mdash;' '—'
    | str replace --all '&minus;' '−'
    | str replace --all '&Uuml;' 'Ü'
    | str replace --all '&uuml;' 'ü'
    | str replace --all '&Auml;' 'Ä'
    | str replace --all '&auml;' 'ä'
    | str replace --all '&Ouml;' 'Ö'
    | str replace --all '&ouml;' 'ö'
    | str replace --all '&szlig;' 'ß'
    | str replace --all '&amp;' '&'
    | str replace --all --regex '\s+' ' '
    | str trim
}

def normalize-header-cell []: any -> string {
    let h = $in | clean-cell

    if $h in ($PARTY_ALIASES | columns) {
        $PARTY_ALIASES | get $h
    } else {
        $h
    }
}

# -----------------------------
# HTML PARSING
# -----------------------------

def html-cell-to-text []: string -> string {
    $in
    | str replace --all --regex '(?i)<(?:s|strike|del)[^>]*>.*?</(?:s|strike|del)>' ' '
    | str replace --all --regex '(?i)<br\s*/?>' ' '
    | str replace --all --regex '<[^>]+>' ' '
    | clean-cell
}

def html-table-rows []: string -> list<list<string>> {
    let html = (
        $in
        | into string
        | str replace --all --regex '[\r\n]+' ' '
        # auskommentierte Zeilen (<!--<tr>…</tr>-->) sind keine Umfragen
        | str replace --all --regex '<!--.*?-->' ''
    )

    $html
    | parse --regex '(?i)<tr[^>]*>(?<row>.*?)</tr>'
    | get row
    | each { |row|
        $row
        | parse --regex '(?i)<t[hd][^>]*>(?<cell>.*?)</t[hd]>'
        | get cell
        | each { html-cell-to-text }
    }
    | where {|cells| ($cells | length) > 0 }
}

def is-header-row [cells: list<string>] {
    let normalized = $cells | each { normalize-header-cell }

    # Beide Bedingungen müssen gelten – sonst gilt z. B. eine Datenzeile mit
    # Auftraggeber "CSU" als Kopfzeile und alle folgenden Zeilen verlieren Parteien.
    let has_datum = ($normalized | any {|c| $c == 'Datum' })
    let has_party = ($normalized | any {|c| $c in $PARTY_HEADER_NAMES })
    $has_datum and $has_party
}

# Alle Spalten hinter „Datum“ sind Parteien – auch unbekannte (z. B. „Pro DM
# Schill“). Sie müssen mitgezählt werden, sonst rutschen die Werte dahinter
# eine Spalte nach links (so fehlte etwa die AfD hinter dem SSW).
def make-header-spec [cells: list<string>] {
    let normalized = $cells | each { normalize-header-cell }
    let datum_idx = $normalized | enumerate | where item == 'Datum' | first | get index
    # Leere Kopfzellen (Abstandsspalte) bleiben als '' stehen, damit die Positionen
    # zu den Datenzellen passen – auch wenn eine Datenzelle einmal leer ist.
    let parties = $normalized | skip ($datum_idx + 1)

    {parties: $parties}
}

# Die Sonstige-Zelle nennt manchmal kleine Parteien einzeln („BSW 3 % Sonst. 3 %“).
# Bekannte Parteien ohne eigene Spalte bekommen ihren Wert, der Rest bleibt Sonstige.
def split-sonstige [rec: record]: nothing -> record {
    let cell = $rec.Sonstige? | default ''
    if not ($cell =~ '[A-Za-zÄÖÜäöü]') {
        $rec
    } else {
        let entries = (
            $cell
            | parse --regex '(?<name>[A-Za-zÄÖÜäöüß][^0-9?]*?)?\s*(?<num>\d+(?:,\d+)?|\?)'
            | each {|e| {name: ($e.name | default '' | str replace --regex '[\s,:]+$' '' | normalize-header-cell), num: $e.num} }
        )
        let known = (
            $entries | where {|e|
                $e.name in $PARTY_HEADER_NAMES and $e.name != 'Sonstige' and $e.num != '?' and (
                    ($rec | get --optional $e.name | default '' | str trim) in ['' '–' '-' '?']
                )
            }
        )
        let rest = $entries | where {|e| not ($e in $known) and $e.num != '?' } | get num
        let with_known = $known | reduce --fold $rec {|e, acc| $acc | upsert $e.name $e.num }
        let sonst = if ($rest | is-empty) {
            if ($entries | any {|e| $e.num == '?' }) { '?' } else { '0' }
        } else {
            $rest | str join ' '
        }
        $with_known | upsert Sonstige $sonst
    }
}

# -----------------------------
# DATE / ZEITRAUM HELPERS
# -----------------------------

def date-part-re [] {
    [
        '(?:'
        '(?:0?[1-9]|[12][0-9]|3[01]|\?\?)'
        '\.'
        '(?:0?[1-9]|1[0-2]|\?\?)'
        '(?:\.\d{4}|\.?)'
        ')'
    ] | str join ''
}

def extract-zeitraum []: any -> any {
    let text = $in | clean-cell
    let date_part = (date-part-re)

    let left_boundary = '(^|[^0-9.])'
    let right_boundary = '([^0-9]|$)'

    let range_re = (
        [
            $left_boundary
            '(?<Zeitraum>'
            $date_part
            '\s*[–-]\s*'
            $date_part
            ')'
            $right_boundary
        ] | str join ''
    )

    let range_hits = $text | parse --regex $range_re

    if not ($range_hits | is-empty) {
        $range_hits | last | get Zeitraum
    } else {
        let single_re = (
            [
                $left_boundary
                '(?<Zeitraum>'
                $date_part
                ')'
                $right_boundary
            ] | str join ''
        )

        let single_hits = $text | parse --regex $single_re

        if ($single_hits | is-empty) {
            null
        } else {
            $single_hits | last | get Zeitraum
        }
    }
}

def date-to-iso-or-null [datum: datetime]: any -> any {
    let raw = $in | clean-cell

    if ($raw == '') or ($raw | str contains '?') {
        null
    } else {
        $raw | getDate $datum | format date '%Y-%m-%d'
    }
}

# -----------------------------
# ROW PARSING
# -----------------------------

def row-to-record [header: record, cells: list<string>] {
    let cells = $cells | each { clean-cell }

    let date_hits = (
        $cells
        | enumerate
        | where {|e| $e.item =~ '^\d{1,2}\.\d{1,2}\.\d{4}$' }
    )

    if ($date_hits | is-empty) {
        {}
    } else {
        let date_idx = $date_hits | first | get index

        let prefix_cells = (
            $cells
            | take $date_idx
            | where {|c| $c != '' }
        )

        let prefix_text = $prefix_cells | str join ' ' | clean-cell
        let zeitraum = $prefix_text | extract-zeitraum

        let bullet_cells = (
            $prefix_cells
            | where {|c| $c | str contains '•' }
        )

        let befragte = (
            if ($bullet_cells | is-empty) {
                try { $cells | get 2 } catch { null }
            } else {
                let b = $bullet_cells | last

                if ($zeitraum == null) or ($zeitraum == '') {
                    $b | clean-cell
                } else {
                    $b | str replace $zeitraum '' | clean-cell
                }
            }
        )

        let non_bullet_prefix = (
            $prefix_cells
            | where {|c| not ($c | str contains '•') }
            | where {|c| $c != $zeitraum }
        )

        let party_values = $cells | skip ($date_idx + 1)

        let party_rec = (
            $header.parties
            | enumerate
            | where {|p| $p.item != '' }
            | reduce --fold {} { |p, acc|
                let value = try { $party_values | get $p.index } catch { null }
                $acc | upsert $p.item $value
            }
        )

        let party_rec = split-sonstige $party_rec

        {
            Institut: (
                try {
                    $non_bullet_prefix | get 0
                } catch { null }
            )
            Auftraggeber: (
                try {
                    $non_bullet_prefix | get 1
                } catch { null }
            )
            Befragte: $befragte
            Zeitraum: $zeitraum
            Datum: (
                try {
                    $cells | get $date_idx
                } catch { null }
            )
        }
        | merge $party_rec
    }
}

def parse-wahlrecht-tables []: string -> table {
    $in
    | html-table-rows
    | reduce --fold { header: null, rows: [] } { |cells, acc|
        if (is-header-row $cells) {
            $acc | upsert header (make-header-spec $cells)
        } else if $acc.header == null {
            $acc
        } else {
            let row = (row-to-record $acc.header $cells)

            if ($row | is-empty) {
                $acc
            } else {
                $acc | upsert rows ($acc.rows | append $row)
            }
        }
    }
    | get rows
}

# -----------------------------
# NORMALIZATION
# -----------------------------

def getNumber []: any -> any {
    let value = $in

    if $value == null {
        null
    } else {
        let raw = (
            $value
            | clean-cell
            | str replace --all '≈' ''
            | str replace --all '%' ' '
            | str replace --all ',' '.'
            | str replace --all --regex '\s+' ' '
            | str trim
        )

        if (
            $raw == ''
            or $raw == '?'
            or $raw == '–'
            or $raw == '-'
            or $raw == '—'
            or $raw == '−'
        ) {
            null
        } else {
            # Nicht `split words`: das zerlegt „4.5“ in 4 und 5.
            let nums = (
                $raw
                | parse --regex '(?<n>\d+(?:\.\d+)?)'
                | get n
                | each { into float }
            )
            # Spannen wie „38–39 %“ als Mittelwert, nicht als Summe
            let nums = if ($raw =~ '^\d+(\.\d+)?\s*[–-]\s*\d+(\.\d+)?$') { [($nums | math avg)] } else { $nums }

            if ($nums | is-empty) {
                if ($raw | str contains '?') {
                    null
                } else {
                    error make {msg: $"Unsupported number format: raw=($raw)"}
                }
            } else {
                let total = $nums | math sum | math round --precision 1
                let txt = $total | into string --decimals 1

                if ($txt | str ends-with '.0') {
                    $total | into int
                } else {
                    $total
                }
            }
        }
    }
}

def getDate [datum: datetime]: string -> datetime {
    let raw = $in | str trim

    if $raw =~ '^\d{1,2}\.\d{1,2}\.\d{4}$' {
        try {
            $raw | into datetime --format '%d.%m.%Y'
        } catch {|err| error make {msg: $"invalid full date: raw=($raw), error=($err.msg)"} }
    } else {
        let text = if ($raw | str ends-with '.') { $raw } else { $"($raw)." }
        let jahr = $datum | format date '%Y' | into int

        let candidates = (
            [($jahr - 1) $jahr ($jahr + 1)]
            | each { |j|
                let candidate = (
                    try { $'($text)($j)' | into datetime --format '%d.%m.%Y' }
                    catch { null }
                )

                if $candidate == null {
                    null
                } else {
                    { date: $candidate, diff: ($datum - $candidate | math abs) }
                }
            }
            | compact
        )

        if ($candidates | is-empty) {
            error make {msg: $"could not infer date: raw=($raw)"}
        } else {
            $candidates | sort-by diff | first | get date
        }
    }
}

def getZeitraum [datum: datetime]: any -> record {
    let original = (
        if $in == null {
            ''
        } else {
            $in | clean-cell
        }
    )

    if $original == '' {
        {Beginn: null, Ende: null}
    } else {
        let z = $original | extract-zeitraum

        if ($z == null) or ($z == '') {
            {Beginn: null, Ende: null}
        } else {
            let date_part = (date-part-re)

            let range_re = (
                [
                    '^\s*(?<Beginn>'
                    $date_part
                    ')\s*[–-]\s*(?<Ende>'
                    $date_part
                    ')\s*$'
                ] | str join ''
            )

            let single_re = (
                [
                    '^\s*(?<Datum>'
                    $date_part
                    ')\s*$'
                ] | str join ''
            )

            let range = $z | parse --regex $range_re

            if ($range | length) > 0 {
                let parsed = $range | first

                {
                    Beginn: ($parsed.Beginn | date-to-iso-or-null $datum)
                    Ende: ($parsed.Ende | date-to-iso-or-null $datum)
                }
            } else {
                let single = $z | parse --regex $single_re

                if ($single | length) > 0 {
                    let parsed = $single | first
                    let d = $parsed.Datum | date-to-iso-or-null $datum

                    {Beginn: $d, Ende: $d}
                } else {
                    {Beginn: null, Ende: null}
                }
            }
        }
    }
}

# -----------------------------
# SCRAPER
# -----------------------------

def scrape-institut [institut: string] {
    let rows = (
        http get --max-time 30sec --headers {
            User-Agent: 'wahlrecht-nu-scraper/1.0'
        } $"https://www.wahlrecht.de/umfragen/landtage/($institut).htm"
        | parse-wahlrecht-tables
        | where {|row| ($row.Datum? | default '' | str trim) =~ '^\d{1,2}\.\d{1,2}\.\d{4}$' }
        | where {|row| not (($row.Befragte? | default '') | str contains 'Bundestagswahl') }
    )

    let party_cols = (
        $rows
        | columns
        | where {|c| not ($c in $META_COLS) }
    )

    $rows
    | update Datum { into datetime --format '%d.%m.%Y' }
    | upsert Zeitraum {|row| $row.Zeitraum? | default null }
    | update cells { getNumber } ...$party_cols
    | insert Methodik { |row|
        let m = (
            ($row.Befragte? | default '' | clean-cell)
            | parse --regex '^\s*(?<m>.*?)\s*•'
        )

        if ($m | is-empty) { null } else { $m.0.m }
    }
    | insert Anzahl { |row|
        let n = (
            ($row.Befragte? | default '' | clean-cell)
            | parse --regex '(?<n>\d{1,3}(?:\.\d{3})*)\s*$'
        )

        if ($n | is-empty) {
            null
        } else {
            $n.0.n | str replace --all '.' '' | into int
        }
    }
    | insert Bundesland $institut
    | insert ZeitraumParsed { |row|
        $row.Zeitraum | getZeitraum $row.Datum
    }
    | insert Beginn {|row| $row.ZeitraumParsed.Beginn }
    | insert Ende {|row| $row.ZeitraumParsed.Ende }
    | reject Zeitraum ZeitraumParsed
}

# -----------------------------
# RUN
# -----------------------------

$INSTITUTE
| each {|i| scrape-institut $i }
| flatten
| sort-by Datum
| update Datum {|| format date '%Y-%m-%d' }
| to json
| save --force laender.json
