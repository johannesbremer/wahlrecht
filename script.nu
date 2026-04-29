def getNumber [] {
  |input|
    | str trim --char '%' 
    | str trim
    | str replace ',' '.' 
    | str replace '–' '0'
    | into float
  }


http get https://www.wahlrecht.de/umfragen/insa.htm
  | query web --as-table ['Datum' 'CDU/CSU' 'SPD' 'GRÜNE' 'FDP' 'LINKE' 'FW' 'AfD' 'BSW' 'Sonstige' 'Befragte' 'Zeitraum']
  | skip 4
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
  | insert Methodik { |row| $row.Befragte | split words | first }
  | insert Anzahl { |row| $row.Befragte | str replace '.' '' | split words | last | into int }
  | reject Befragte
  | insert Beginn { |row| $row.Zeitraum | str substring 0..5 }
  | insert Ende { |row| $row.Zeitraum | str substring 9..14 }
  | reject Zeitraum
  | to json
