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

def getDate [datum: datetime]: string -> datetime {
    let raw = $in | str trim

    if $raw =~ '^\d{2}\.\d{2}\.\d{4}$' {
        try {
            $raw | into datetime --format '%d.%m.%Y'
        } catch {|err| error make {msg: $"invalid full date: raw=($raw), error=($err.msg)"} }
    } else {
        let text = if ($raw | str ends-with '.') {
            $raw
        } else {
            $"($raw)."
        }

        let jahr = $datum | format date '%Y' | into int

        let candidates = (
            [
                ($jahr - 1)
                $jahr
                ($jahr + 1)
            ]
            | each { |j|
                let candidate = (
                    try {
                        $'($text)($j)' | into datetime --format '%d.%m.%Y'
                    } catch {
                        null
                    }
                )

                if $candidate == null {
                    null
                } else {
                    {
                        date: $candidate
                        diff: ($datum - $candidate | math abs)
                    }
                }
            }
            | compact
        )

        if ($candidates | length) == 0 {
            error make {msg: $"could not infer date: raw=($raw), normalized=($text), reference=($datum | format date '%d.%m.%Y')"}
        } else {
            $candidates
            | sort-by diff
            | first
            | get date
        }
    }
}

def getZeitraum [datum: datetime]: string -> record {
    let z = $in | str trim

    let range = (
        $z
        | parse --regex '^\s*(?<Beginn>\d{2}\.\d{2}(?:\.\d{4}|\.?))\s*[–-]\s*(?<Ende>\d{2}\.\d{2}(?:\.\d{4}|\.?))\s*$'
    )

    if ($range | length) > 0 {
        let parsed = $range | first

        {
            Beginn: ($parsed.Beginn | getDate $datum)
            Ende: ($parsed.Ende | getDate $datum)
        }
    } else {
        let single = (
            $z
            | parse --regex '^\s*(?<Datum>\d{2}\.\d{2}(?:\.\d{4}|\.?))\s*$'
        )

        if ($single | length) > 0 {
            let parsed = $single | first
            let d = $parsed.Datum | getDate $datum

            {Beginn: $d, Ende: $d}
        } else {
            error make {msg: $"Unsupported Zeitraum format: ($z)"}
        }
    }
}

with-env { config: ($env.config | upsert float_precision 1) } {
    [
        'allensbach'
        'emnid'
        'forsa'
        'politbarometer'
        'gms'
        'dimap'
        'insa'
        'yougov'
        'ipsos'
    ] | each { |institut|

        let skipnumber = if ($institut == 'allensbach') { 5 } else { 4 }

        http get $"https://www.wahlrecht.de/umfragen/($institut).htm"
        | str replace --all '<th class="dat">&nbsp;</th>' '<th class="dat">Datum</th>'
        | if ($institut == 'politbarometer') {
            str replace --all --regex '<td>&nbsp;</td>\s*<th class="befr">Befragte</th>' '<th>&nbsp;</th><th class="befr">Befragte</th>'
          } else { $in }
        | query web --as-table [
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
        | skip $skipnumber
        | where Befragte != 'Bundestagswahl'
        | update Datum {|| into datetime --format '%d.%m.%Y' }
        | update CDU/CSU {|| getNumber }
        | update SPD {|| getNumber }
        | update GRÜNE {|| getNumber }
        | update FDP {|| getNumber }
        | update LINKE {|| getNumber }
        | update FW {|| getNumber }
        | update AfD {|| getNumber }
        | update BSW {|| getNumber }
        | update Sonstige {|| getNumber }
        | insert Methodik { |row|
            if ($row.Befragte | str contains '•') {
                $row.Befragte | split words | first
            } else {
                null
            }
          }
        | insert Anzahl { |row|
            $row.Befragte
            | str replace '.' ''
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
        | insert Ende   {|row| $row.ZeitraumParsed.Ende }
        | reject Zeitraum ZeitraumParsed
    } | flatten | sort-by Datum | to json | save --force wahlrecht.json
}
