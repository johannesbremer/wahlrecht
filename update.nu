# Aktualisiert die Umfragedaten (wahlrecht.json + laender.json).
#
#   nu update.nu   # wahlrecht.de neu scrapen, mit Archivdaten zusammenführen
#
# Die Seite bindet beide Dateien beim Build direkt ein: `pnpm dev` bzw. `pnpm build`.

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

def main [] {
    cd $env.FILE_PWD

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

    let bund = merge-archive $old_bund (open wahlrecht.json) 'Institut'
    let laender = merge-archive $old_laender (open laender.json) 'Bundesland'
    $bund | to json | save --force wahlrecht.json
    $laender | to json | save --force laender.json

    let neueste = [($bund | get Datum | math max) ($laender | get Datum | math max)] | math max
    print $"✓ ($bund | length) Bundes- und ($laender | length) Landesumfragen, neueste vom ($neueste)"
}
