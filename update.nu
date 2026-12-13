# Aktualisiert die Umfragedaten und baut die Visualisierung neu.
#
#   nu update.nu              # wahlrecht.de neu scrapen + viz/data.js bauen
#   nu update.nu --no-scrape  # nur viz/data.js aus den vorhandenen JSON-Dateien bauen
#
# Danach einfach viz/index.html im Browser öffnen (kein Server nötig).

# Ältere Zeilen behalten, die wahlrecht.de inzwischen auf Archivseiten verschoben hat:
# Pro Quelle (Institut bzw. Bundesland) bleiben alte Zeilen erhalten, die vor der
# frühesten neu gescrapten Zeile dieser Quelle liegen. Alles ab dort kommt frisch.
def merge-archive [old: list<any>, new: list<any>, key: string]: nothing -> list<any> {
    let earliest = (
        $new
        | group-by {|r| $r | get $key }
        | transpose k rows
        | reduce --fold {} {|g, acc| $acc | insert $g.k ($g.rows | get Datum | math min) }
    )
    let kept = (
        $old | where {|r|
            let e = $earliest | get --optional ($r | get $key)
            $e == null or $r.Datum < $e
        }
    )
    $kept | append $new | sort-by Datum
}

def main [
    --no-scrape  # vorhandene wahlrecht.json / laender.json verwenden
] {
    cd $env.FILE_PWD

    if not $no_scrape {
        let old_bund = if ('wahlrecht.json' | path exists) { open wahlrecht.json } else { [] }
        let old_laender = if ('laender.json' | path exists) { open laender.json } else { [] }

        print 'Lade Umfragen von wahlrecht.de (Bund + Länder parallel) …'
        # script.nu braucht `query web`. Das Plugin neben dem laufenden nu passt immer
        # zur Version – ein veraltetes Plugin in der Registry (z. B. ~/.cargo/bin) nicht.
        let query_plugin = $nu.current-exe | path dirname | path join 'nu_plugin_query'
        # Leere (nicht existierende) Registry, damit nur dieses Plugin geladen wird.
        let empty_registry = $nu.temp-dir | path join 'wahlrecht-no-plugins.msgpackz'
        let plugin_args = if ($query_plugin | path exists) {
            ['--plugin-config' $empty_registry '--plugins' $query_plugin]
        } else { [] }
        ['script.nu' 'script2.nu'] | par-each {|s| ^$nu.current-exe ...$plugin_args $s } | ignore

        merge-archive $old_bund (open wahlrecht.json) 'Institut' | to json | save --force wahlrecht.json
        merge-archive $old_laender (open laender.json) 'Bundesland' | to json | save --force laender.json
    }

    let bund = open wahlrecht.json
    let laender = open laender.json

    let payload = {
        generated: (date now | format date '%Y-%m-%dT%H:%M:%S')
        bund: $bund
        laender: $laender
    } | to json --raw

    mkdir viz
    $"// Automatisch erzeugt von update.nu – nicht von Hand bearbeiten.\nwindow.WAHL = ($payload);\n"
    | save --force viz/data.js

    let neueste = [($bund | get Datum | math max) ($laender | get Datum | math max)] | math max
    print $"✓ viz/data.js geschrieben: ($bund | length) Bundes- und ($laender | length) Landesumfragen, neueste vom ($neueste)"
}
