# Obloha v186 — akceptácia podľa auditu

Zmeny sú iba klientské. Verifikácia, 10° a blízka výnimka 5° / 10 km,
body, Denník, Atlas, ukladanie offline a backend sa nemenia.

| Časť auditu | Zapracované / akceptácia |
| --- | --- |
| Hlavička a stav | Miesto má aktívny režim a prístupný názov; „Naživo“ označuje zdroj. Bez Beta štítku na Oblohe, ostáva v pätičke. Dnes nesie sériu a vstup do noviniek. |
| Radar | Stabilné SVG šípky, orientačná legenda, nefarebné označenie spôsobilosti a mávnutia, odhad ohraničený plátnom, zrozumiteľný prázdny zoznam. |
| Karta letu | Najprv názov/rodina, kód sekundárne; v Spotteri zostávajú AZ/EL, registrácia a jednotky. Kompas a Mávni v jednom bloku, bez duplicity sticky/FAB. |
| Dostupnosť | Jasné nízke/blízke, GPS, mestské, zastarané a offline stavy. Manuálna poloha ostáva aj pri odmietnutí GPS. |
| Po mávnutí | Výsledok stále zbalený, žiadny automatický dialóg. Opakovaná obsluha viditeľného zoznamu a tlačidla nemení fokus na okno. |
| Zoznam | Zoskupenie pri otvorení, živé statusy, stabilná identita riadka, návrat fokusu. Klávesnica i dotyk. |
| Vedľajšie akcie | Detail trasy a sledovanie sú oddelené od Mávni; upozornenie iba na požiadanie; jasnejšie označenie zvuku a obmedzenie inštalačnej ponuky. Samostatný vstup do zameriavania senzormi. |
| Povolenia | Kamera sa pýta na kameru až po otvorení; smer a zameranie na výslovný dotyk. Slovný smer dostupný bez senzora. |
| Terén | Fyzický iPhone s už uloženou ikonkou, VoiceOver, slnko a malý test s nováčikmi sú samostatné kroky. Syntetické testy ich nenahrádzajú. |

Akceptácia: Chromium a WebKit, 320/390 px, testované až 200 % písmo.
Testy: skutočné dotyky na tri lietadlá bez zatvárania okna, hit-test
na kompas, hlásenie blízkeho letu, prepnutie na mesto, čitateľnosť
začiatku/skončenia výpadku, vrátenie fokusu, povolenia na požiadanie.
