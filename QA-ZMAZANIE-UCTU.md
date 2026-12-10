# Zmazanie hráčskeho účtu — návrh, nie dôkaz úplného výmazu
- Aktuálne serverový endpoint overí token, zruší ho, odstráni hráčske údaje, e-mailovú zálohu, kódy, odbery a prepojenia. Tlačidlo zatiaľ používa dvojité ťuknutie.
- Tento návrh pridáva výslovné textové potvrdenie, opakovanie s tým istým tokenom po strate odpovede, vyčistenie aktívneho profilu a jeho rovnakých lokálnych kópií bez súrodencov, vyčistenie metadát kamarátov a cache. Nedotýka sa anonymných súčtov. Produkcia sa nemení.
- Pred vydaním požadujeme syntetický test na dočasnej databáze: výpadok po serverovom úspechu, reload/retry, aktivita z inej karty, prepnutie profilu, prihlasovacie kódy, záloha a cache bez prezývky.
- Otvorené: staré doručenky pozdravov bez identifikátora príjemcu, odvodené údaje štafety, texty oznámení u príjemcov, preteky zápisu počas výmazu a retencia externých spracovateľov/záloh. Nemožno ich vymazať hromadne podľa prezývky. Kým nie je známa väzba a retencia, netvrdiť že je odstránené úplne všetko.
- Lokálne kópie v inom prehliadači alebo zariadení, prípadne súbory a zdieľané kópie, aplikácia nevie na diaľku odstrániť. Potvrdenie musí toto obmedzenie uvádzať.
