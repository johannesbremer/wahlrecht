def getNumber []: string -> float {
  str trim --char '%'
  | str trim
  | str replace ',' '.'
  | str replace '–' '0'
  | str replace 'PIR 3 %Sonst. 5' '8'
  | into float
}

['allensbach',
  'emnid',
  'forsa',
  'politbarometer',
  'gms',
  'dimap',
  'insa',
  'yougov',
  'ipsos'] | each { |institut|

  let skipnumber = if ($institut == 'allensbach') { 5 } else { 4 }

  http get $"https://www.wahlrecht.de/umfragen/($institut).htm"
    | str replace --all '<th class="dat">&nbsp;</th>' '<th class="dat">Datum</th>'
    | if ($institut == 'politbarometer') {
       str replace --all --regex '<td>&nbsp;</td>\s*<th class="befr">Befragte</th>' '<th>&nbsp;</th><th class="befr">Befragte</th>'
      } else { $in }
    | query web --as-table ['Datum'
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
      'Zeitraum']
    | skip $skipnumber
    | where Befragte != 'Bundestagswahl'
    | update Datum {|| into datetime } 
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
          'T'
        }
      }
    | insert Anzahl { |row| $row.Befragte | str replace '.' '' | split words | last | into int }
    | reject Befragte
    | insert Beginn { |row| $row.Zeitraum | str substring 0..5 }
    | insert Ende { |row| $row.Zeitraum | str substring 9..14 }
    | reject Zeitraum
    | insert Institut $institut
} | flatten | sort-by Datum

