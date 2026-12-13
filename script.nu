const INSTITUTE = [
    allensbach
    emnid
    forsa
    politbarometer
    gms
    dimap
    insa
    yougov
    ipsos
]

const PARTY_COLS = [
    'CDU/CSU'
    'SPD'
    'GRÜNE'
    'FDP'
    'LINKE'
    'FW'
    'AfD'
    'BSW'
    'Sonstige'
]

const TABLE_COLS = [
    'Datum'
    'CDU/CSU'
    'SPD'
    'GRÜNE'
    'FDP'
    'LINKE'
    'FW'
    'AfD'
    'BSW'
    'Sonstige'
    'Befragte'
    'Zeitraum'
]

def normalize-wahlrecht-html [institut: string]: string -> string {
    str replace --all '<th class="dat">&nbsp;</th>' '<th class="dat">Datum</th>'
    | if $institut == 'politbarometer' {
        str replace --all --regex '<td>&nbsp;</td>\s*<th class="befr">Befragte</th>' '<th>&nbsp;</th><th class="befr">Befragte</th>'
    } else {
        $in
    }
}

# Welche der erwarteten Spalten hat die Kopfzeile dieser Seite wirklich?
# `query web --as-table` liefert nur einen Fehler-Record, sobald eine Spalte fehlt
# (z. B. führt INSA keine FW-Spalte mehr).
def present-columns []: string -> list<string> {
    let thead = (
        $in
        | str replace --all --regex '[\r\n]+' ' '
        | parse --regex '(?i)<thead>(?<h>.*?)</thead>'
    )
    let headers = if ($thead | is-empty) { [] } else {
        $thead.0.h
        | parse --regex '(?i)<th[^>]*>(?<c>.*?)</th>'
        | get c
        | each { str replace --all --regex '<[^>]+>' '' | str trim }
    }
    $TABLE_COLS | where {|c| $c in $headers }
}

def scrape-institut [institut: string]: nothing -> table {
    let html = (
        http get --max-time 30sec --headers {
            User-Agent: 'wahlrecht-nu-scraper/1.0'
        } $"https://www.wahlrecht.de/umfragen/($institut).htm"
        | normalize-wahlrecht-html $institut
    )
    let cols = $html | present-columns
    let rows = $html | query web --as-table $cols
    if ($rows | describe) =~ '^record' {
        error make {msg: $"query web fand die Tabelle nicht: institut=($institut), spalten=($cols | str join ', ')"}
    }

    $rows
    | each {|row| $PARTY_COLS | reduce --fold $row {|p, acc| if $p in ($acc | columns) { $acc } else { $acc | insert $p null } } }
    | where {|row| ($row.Datum? | default '' | str trim) =~ '^\d{2}\.\d{2}\.\d{4}$' }
    | where {|row| not (($row.Befragte? | default '') | str contains 'Bundestagswahl') }
    | update Datum { into datetime --format '%d.%m.%Y' }
    | update cells { getNumber } ...$PARTY_COLS
    | insert Methodik { |row|
    let m = $row.Befragte | parse --regex '^\s*(?<m>\S+)\s*•'
    if ($m | is-empty) { null } else { $m.0.m }
}
    | insert Anzahl { |row|
        $row.Befragte
        | str replace --all '.' ''
        | split words
        | last
        | into int
    }
    | reject Befragte
    | insert Institut $institut
    | insert ZeitraumParsed { |row|
        try {
            $row.Zeitraum | getZeitraum $row.Datum
        } catch { |err|
            error make {
                msg: $"bad Zeitraum: institut=($row.Institut), datum=($row.Datum | format date '%d.%m.%Y'), zeitraum=($row.Zeitraum), error=($err.msg)"
            }
        }
    }
    | insert Beginn {|row| $row.ZeitraumParsed.Beginn }
    | insert Ende {|row| $row.ZeitraumParsed.Ende }
    | reject Zeitraum ZeitraumParsed
}
def getZeitraum [datum: datetime]: string -> record<Beginn: string, Ende: string> {
    let z = $in | str trim
    let range = (
        $z
        | parse --regex '^\s*(?<Beginn>\d{2}\.\d{2}(?:\.\d{4}|\.?))\s*[–-]\s*(?<Ende>\d{2}\.\d{2}(?:\.\d{4}|\.?))\s*$'
    )
    if ($range | length) > 0 {
        let parsed = $range | first
        {
            Beginn: ($parsed.Beginn | getDate $datum | format date '%Y-%m-%d')
            Ende: ($parsed.Ende | getDate $datum | format date '%Y-%m-%d')
        }
    } else {
        let single = (
            $z
            | parse --regex '^\s*(?<Datum>\d{2}\.\d{2}(?:\.\d{4}|\.?))\s*$'
        )
        if ($single | length) > 0 {
            let parsed = $single | first
            # Als reines Datum speichern – ein datetime würde mit der lokalen Zeitzone
            # serialisiert (+01:00 auf dem Mac, +00:00 im CI) und täglich einen Diff erzeugen.
            let d = $parsed.Datum | getDate $datum | format date '%Y-%m-%d'
            {Beginn: $d, Ende: $d}
        } else {
            error make {msg: $"Unsupported Zeitraum format: ($z)"}
        }
    }
}

def getDate [datum: datetime]: string -> datetime {
    let raw = $in | str trim

    if $raw =~ '^\d{2}\.\d{2}\.\d{4}$' {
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

def getNumber []: any -> any {
    let value = $in
    if $value == null {
        null
    } else {
        let raw = (
            $value
            | into string
            | str trim --char '%'
            | str trim
            | str replace ',' '.'
            | str replace 'PIR 3 %Sonst. 5' '8'
        )
        if (
            $raw == ''
            or $raw == '–'
            or $raw == '-'
            or $raw == '—'
            or $raw == '−'
        ) {
            null
        } else if $raw =~ '^[-+]?\d+(\.0*)?$' {
            $raw | into float | into int
        } else if $raw =~ '^[-+]?\d+\.\d+$' {
            let rounded = $raw | into float | math round --precision 1
            let rounded_text = $rounded | into string --decimals 1
            if ($rounded_text | str ends-with '.0') {
                $rounded | into int
            } else {
                $rounded
            }
        } else {
            error make {msg: $"Unsupported number format: raw=($raw)"}
        }
    }
}

$INSTITUTE
| each {|institut| scrape-institut $institut }
| flatten
| sort-by Datum
| update Datum {|| format date '%Y-%m-%d' }
| to json
| save --force wahlrecht.json
