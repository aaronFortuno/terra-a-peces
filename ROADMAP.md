# Cotes, peces i connexions

## Beta 0.64

- Disponible. Pressupost de filament al taller, als lots i a Món immens, amb purga configurable i safates opcionals.
- Pendent. Contrastar el pes estimat amb els grams de model i de purga del laminador per a plaques de costa, plana i alta muntanya amb el mateix perfil d’impressió.

## Beta 0.63

- Disponible. Exploració modular de fins a 64 × 64 amb detall local, desat de la recepta i impressió per zones d’una placa.
- Pendent. Edició per sectors, selecció de zones ja impreses i lots de múltiples plaques en mons grans. Cal comprovar físicament les juntes de zones impreses per separat.

## Beta 0.62

- Disponible al taller. Cotes i barreja integrades al visor, peces noves amb un clic i variants sobre el tauler, codi J, inventari i impressió selectius, pintura de cobertes, costes i desembocadures del generador 48.
- Per validar físicament. Lectura del gravat en tres files de quatre, juntes de les peces afegides i contrast dels conreus impresos.
- Pendent. Desar i reobrir la disposició irregular sencera. La primera versió desa les peces acceptades individualment. Una peça que exigeix perfils incompatibles o un pas especial que no es pugui reproduir queda sense omplir.

## Què es pot combinar a la beta 0.62

Cada punt de la graella fixa la cota comuna de fins a quatre tessel·les. Les alçades són mil·límetres des de la base i serveixen per construir paisatges inventats. No equivalen a una escala geogràfica.

| Vèrtex | Cota | Ús |
| --- | ---: | --- |
| Mar | 4,40 | Superfície marina i costes |
| Plana | 6,35 | Interior, ribera i platja |
| Muntanya | 16 | Massís, coll i vessant modulars |
| Alta muntanya | 23 | Cims i carenes, amb cotes interiors variables |

Els estanys modulars ajusten el nivell a les entrades i al desguàs. El coll alpí **A** és un pas a 27 mm al centre de la vora entre crestes o entre cresta i pic. Manté la cota dels dos vèrtexs. El generador 42 permet girs i bifurcacions i conserva el pas dels rius i les carreteres.

Un costat es llegeix d’un vèrtex a l’altre. Les dues peces que el comparteixen utilitzen el mateix perfil. Si girem una peça física, cal comprovar els dos extrems en el sentit correcte i el perfil sencer. El fet que dues peces tinguin el mateix nom o els mateixos encaixos mecànics no garanteix la continuïtat del paisatge.

La revisió 47 manté el codi de paisatge. La propietat opcional `foot` diferencia les bases individuals planes (S1) i les que porten quatre mitges ranures (P1). Una C final demana contrast al 3MF. Els fitxers sense aquesta propietat conserven la geometria anterior, inclosos els codis de vora. Per a les peces noves, aquests símbols només apareixen al taller i a la guia.

Control digital de 9 × 9 a 70 mm, Sorpresa local, llavor 43, quatre ranures i capes de 0,20 mm. El planificador passa de 21 a 10 plaques amb els colors intactes i a 9 amb reducció selectiva en 8 peces. Bambu Studio ha laminat una placa de nou peces amb el contrast a la tercera capa. Queden pendents la prova física de llegibilitat, l’opacitat dels filaments i l’ajust de les papallones flexibles sense safata.

| Extrems | Perfils disponibles | Continuïtat |
| --- | --- | --- |
| Tots | Natural | Uneix els dos extrems amb un perfil que depèn de les cotes |
| Mar i terra ferma | Més terra, més mar o penya-segat | Canvia el punt de pas de la costa o concentra el desnivell en 6,5 mm |
| Plana i plana | Riu | Pas central d’uns 3,8 mm d’ample amb aigua a 5,45 mm |
| Dues muntanyes de qualsevol altitud | Coll o vall en U | Pas central a 12 o 10,2 mm |
| Un o dos vèrtexs d’estany | Natural | Superfície d’aigua a la cota de l’estany |

El selector de formes permet canviar l’interior amb les mateixes vores. Inclou mar obert, illa, arxipèlag, cap, badia, cala, platja, costa, estret, penya-segat, plana, serralada, cim, coll, vall glacial, estany, riu i meandre. Algunes combinacions només admeten una forma. Les variants canvien el detall interior. Un riu pot entrar per un costat, fer una corba, travessar una plana o trobar-se amb altres braços. Els cursos són esquemàtics i encara no simulen una xarxa de drenatge.

Les peces individuals fan 50, 60 o 70 mm de costat. Un bloc rectangular de dues, tres o quatre peces comparteix una sola base. Té una mitja ranura de papallona per cada costat exterior de tessel·la, amb fondària de 2,6 mm. Un solc superior opcional de 0,3 mm ressegueix les divisions internes i s’atura abans del perímetre. Les proves de malla no acrediten l’ajust físic.

Els JSON v1 i v2 conserven la geometria original per reimprimir-los. Als taulers nous, la v3 substitueix les ondulacions periòdiques de la vora natural per irregularitats a diverses escales. Un mateix parell de cotes continua tenint un perfil intercanviable. Guarda el JSON, especialment si has editat una illa aleatòria.

## Codis compactes · 0.58

- La propietat opcional `codeVersion: 2` versiona el gravat sense canviar la revisió 47 del paisatge. Els JSON antics mantenen la matriu original. Els codis locals amb X segueixen necessitant el lot o el codi portàtil.
- El diccionari de cinc signes reserva els primers 10.801.472 valors. Per conservar els codis antics de cinc signes més cinc opcions, la nova sèrie de deu comença al prefix numèric 11.000.000. Permet les llavors 0–2047, les sis densitats, els sis modes de generació, les dimensions, l’escala, el costat i la posició, sense una variant manual. La variant natural es recupera de la llavor.
- Els codis antics de dotze signes no comencen per A. La taula de 304 mides vàlides conté 37.968 posicions. El nou rang amb A permet codificar, entre altres casos, Sorpresa amb les densitats inicials i qualsevol llavor de 32 bits. Els casos que necessiten més espai usen quinze signes. La reconstrucció comprova el codi tornant-lo a generar.
- Control de compatibilitat de l’E6 (9 × 9, llavor 43, 70 mm, local). El codi anterior `ADE7WGTHPHF` reprodueix l’STL original i `35R69 UK5XJ` conserva la superfície i les vores. L’E6 de llavor 2048 dona `AUVP EJF7 Y5U2`.

## Camps i codis generatius · 0.51

- Safates S1 per a tessel·les de 50, 60 i 70 mm. Les 432 combinacions de dimensions, jocs i separadors passen els controls digitals. Les 144 safates de 50 mm conserven la geometria original. Cal comprovar la vora fina i l’ajust físic amb tessel·les de 70 mm.
- Bloc B1 al taller (0.53). A **Peça o bloc**, el format de 2 × 2 per a safata exporta un STL monocrom o un 3MF multicolor amb ranures creuades. El marc de prova comparteix l’ajust del bloc. `node prototypes/check-block.js --stl` i `node validate-block.js` reprodueixen el cas A9–B10 (Sorpresa, 8 × 24, llavor 43, escala local, generador 47). Bambu Studio ha laminat el bloc de 70 mm per tessel·la en una placa amb quatre filaments. Pendents l’encaix físic i l’extensió a lots.

- Sorpresa 8 × 24, llavor 43, peces de 70 mm i quatre filaments. Es generen 45 parcel·les locals en sis peces i 113 de regionals en 21 peces. Les 352 unions de cada escala encaixen en tots dos sentits. Queda pendent la prova física dels solcs i dels gravats.
- El diccionari de la v47 es defineix a `piece-code.js`. Cal conservar l’ordre de l’alfabet, les sèries, els intervals, les opcions i el generador d’aquesta revisió. El control de referència és **FV2F7**. Els 576 STL de la prova a tres escales s’han reproduït a partir del codi sense inventari.
- Les edicions lliures poden superar l’espai del gravat. El codi portàtil TP1 inclou el context comprimit. La referència local de sis signes diferencia posicions d’un mateix tauler. Si coincideix en més d’un lot, el taller ofereix les alternatives.

## Carreteres arran de costa · 0.50

- El generador v46 busca trams consecutius de plana amb dos accessos oposats i la mateixa orientació del mar. Aproxima la via a la riba sense modificar l’aigua. Conserva els passos existents als extrems, a les cruïlles i als ponts.
- Entre dues planes aptes, el pas lateral ocupa un quart o tres quarts de la vora. Les marques complementàries **4=←** i **4=→** permeten girar i combinar peces. Desactivar l’opció recupera el traçat anterior. El JSON conserva la tria.
- Control digital de Sorpresa 8 × 24, llavor 43 i peces de 70 mm. Les 352 unions encaixen en tots dos sentits a cada escala. A escala regional la distància lateral mitjana de la via al mar baixa de 52,5 a 41,0 mm a B15–B16 i de 71,4 a 60,2 mm a D11–D12. S’han mesurat 112 seccions per peça. Queda pendent la prova física.

## Pas costaner i camins entre veïnats · 0.49

- El generador v45 prova primer una carretera interior a la peça marítima quan té una vora de terra contínua i l’oposada oberta al mar. Reutilitza el perfil mixt amb carretera en tots dos accessos. Sense una riba apta, es manté la tria entre desviament i pont de la v44.
- A Sorpresa 8 × 24, llavor 43, peces de 70 mm i escala regional, B14 connecta B13 i B15 per terra i C13 manté el pont. Canviar de variant al visor ajusta les dues ribes. Els JSON anteriors continuen amb el seu generador.
- Els camins entre veïnats uneixen dos ramals dins de la peça. El control regional dona 6 connexions directes amb densitat normal i 17 amb densitat alta. Verificació digital, pendent de prova física.

## Densitats interiors i desviaments · 0.48

- Generador v44. Les dues densitats interiors comparteixen reserves d’espai amb llavor estable. Canviar una capa deixa intacta l’altra i no crea sortides noves a les vores. Els JSON anteriors conserven els interruptors.
- Sorpresa substitueix un pont marítim si la volta terrestre compatible té com a màxim sis trams i un cost de fins a set. Penalitza muntanya i desnivell, aprofita vies i evita rius, regions especials i passos incompatibles. En editar, es pot acceptar també una volta més llarga.
- Control de 8 × 24, 70 mm, llavor 43. A escala regional B14 queda lliure, C13 conserva el pont i les densitats baixa, normal i alta generen 30, 77 i 116 camins secundaris respectivament.

## Ponts marítims i camins veïnals · 0.47

- En un tauler modular nou, dues ribes oposades es poden unir a través d’una sola peça de mar. El codi P identifica els accessos. El tauler i els pilars interiors es generen a la mateixa peça. El pont s’edita sencer.
- Control reproduïble amb Sorpresa, 8 × 24, llavor 43, escala regional, costat de 70 mm i densitats normals. Els ponts de C13 i B14 enllacen a B13. Els ramals no creen ports a les vores.
- Pendent de prova física amb les tres amplades de tauler. No s’admeten cruïlles damunt del mar ni passos en diagonal per vèrtexs.

## Del bosc al desert · 0.45

El generador 41 estima la distància al desert amb els vuit veïns de cada peça. Una variació de la distància en coordenades del tauler dibuixa els entrants i les clarianes. La vegetació perd densitat i alçada sense alterar les cotes de connexió. La sorra es queda a les peces àrides i els JSON anteriors continuen amb el generador desat.

Control digital de 8 × 24 amb la llavor 43, peces de 70 mm, roques i quatre filaments. Es conserven les 9, 7 i 4 peces àrides segons l’escala, la xarxa i les poblacions. A les tres escales s’han comprovat les 352 unions en tots dos sentits.

## Regions àrides · 0.44

El generador 40 conserva el format de fitxer 39. La llavor tria un clima compartit entre escales. Després de situar la xarxa i les formes regionals, Sorpresa busca grups de plana interior amb un mínim de quatre peces connectades per costats. El nucli creix fins a onze peces i reserva espai per a dunes i roca. Cada peça conserva les connexions de plana i es pot repintar per separat.

Control de 8 × 24 amb llavor 43, costat de 70 mm i roques actives. Les escales local, regional i continental donen respectivament 9, 7 i 4 peces àrides. La comprovació és digital.

## Guia interactiva · 0.43.1

La guia permet practicar al tauler i reconeix les accions fetes. El pas 5 agrupa la mida física i l’escala. La guia es pot tancar sense descartar traços pendents.

## Paisatges àrids i pinzell · 0.43

Les formes opcionals `dunes` i `desert` aprofiten la cota de plana. Amb el generador 38 només s’apliquen quan es pinten. Es mantenen les vores i la geometria de les llavors ja desades. El gest complet es valida en deixar anar el punter.

La guia es pot repetir al peu del taller. Només el domini públic activa Umami. Els esdeveniments admeten categories tancades d'escala, eina, format i recorregut, sense dades del tauler.

## Retalls i detalls del paisatge · 0.42

El format v39 conserva la revisió del generador i la finestra visible sobre el paisatge. Els taulers retallats mantenen les dades de generació exteriors per conservar les unions i poder recuperar-les. Es carreguen malles només de la selecció visible. El context complet admet fins a 48 files, 48 columnes i 960 peces en total quan es retalla per una banda i es creix per l’altra.

El generador v38 incorpora torrents i ramals interiors a les tres escales. El pressupost de roca opcional es comprova sobre els materials de la malla refinada de cada peça. En agrupar peces amb paletes diferents, un bloc encara pot necessitar més colors. Queda pendent la prova física dels traços fins.

## Edició contextual · 0.41

Els controls del visor segueixen la projecció de la càmera. Les variants utilitzen la mateixa operació que el selector lateral. La franja d’ampliació es pot projectar als quatre costats. El format v37 dels taulers ampliats conserva la revisió del generador, l’origen i l’amplada inicial de la graella. Això permet renumerar les peces sense canviar les coordenades del relleu ni els punts de pas dels rius. Els JSON anteriors continuen sent llegibles.

## Safates modulars S1 · 0.38

Prototip per a peces soltes de 50 mm, d’1 × 1 a 4 × 4 cel·les amb pas inicial de 52,4 mm. Té vores d’1 mm, separadors de 2 mm i un joc per banda de 0,1, 0,2 o 0,3 mm. Les ranures sota la base fan 2,6 mm de fondària. Les papallones de 2,4 mm tenen bisells i tres ajustos. El generador de safates és independent de la geometria de relleu v36.

**Flex F1 · 0.39.** Les rígides poden caure. Es recupera el pilot de quatre aletes de Relleu Obert amb dos ressalts alternatius i un ull d’extracció, compatible amb la ranura S1.

**Proper pas.** Provar les dues A i, si ballen, les dues B en dues safates S1 de 2 × 2. Revisar la retenció, l’extracció i la fatiga després de cinc cicles. Si la fricció és insuficient, valorar una llengüeta amb topall interior en una nova ranura S2, que requeriria reimprimir les safates.

## Regions automàtiques a Sorpresa · 0.37

El generador v36 situa el fiord i el congost després de les xarxes. Es desen com a regions editables i es recuperen del JSON sense tornar a triar candidats. El control de 8 × 24, 70 mm, escala continental i llavor 43 comprova les 352 unions en tots dos sentits, els codis complementaris, el desguàs i els sòlids de les dues regions. Queda pendent provar físicament les juntes 5F i 6F.

## Taller i grans accidents · 0.36

L’edició i la impressió tenen panells independents que comparteixen espai en pantalles estretes. El visor segueix visible quan es canvia d’eina. A «Relleus» es poden explorar un fiord i un congost de 4 × 3 peces cadascun.

El format v35 afegeix regions de fiord i congost. La boca del fiord es resol a partir del mar obert i el congost segueix una llera existent. Els passos interiors del congost tenen secció pròpia i el sufix G. Les formes individuals de la v33 es conserven per a reimpressions. Queda pendent provar les unions impreses.

## Ampliació i paleta · 0.35

L’ampliació al sud i a l’est conserva l’origen i els índexs de fila i columna de cada peça. El visor reutilitza les malles sense canvis, també en desfer. El format v34 permet indicar a cada sortida quantes peces prolonguen el riu a la cota que tenia. Les versions anteriors es poden continuar obrint.

La paleta de relleu actua peça a peça. El traç continu es manté per a rius i vies.

## Dibuix continu · 0.34

El visor i el mapa comparteixen el mateix pinzell de relleu. Els traços de riu i carretera uneixen les peces per costats consecutius fins i tot si el punter salta cel·les. Una passada de relleu o de carretera compta com una acció. Els rius es confirmen quan arriben a una sortida vàlida. Es conserva el format de geometria v33.

## Cinc accidents · v33

El tauler **Relleus** serveix per comparar volcà i altiplà, vall en V i congost, i explorar un fiord obert al mar. Les formes es pinten peça a peça. La vall i el congost poden encadenar-se al llarg d’un curs existent. La comprovació de malles i unions és digital.

## Capacitat de la impressora · 0.32.1

Cada navegador pot recordar d’1 a 16 colors automàtics i ocultar els avisos. La tria adapta els lots, la reducció de colors i la confirmació d’exportació. Les peces i el format de la geometria es mantenen a v32. A la serralada de prova amb xarxa, amb quatre bobines hi ha 11 peces per revisar, amb cinc només B4 i amb sis o més cap.

## Cims travessats i continuïtat del color · v32

El patró de prova és **Terrasses**, 8 × 8, llavor 42, escala regional, 50 mm. La còpia de prova afegeix una carretera C1–C2–D2–D3–C3–C4–B4–B5–B6–C6 i l’afluent A3–B3–B4–C4–C5. Es comproven les 112 unions en ambdós sentits, els blocs, els sòlids i el desguàs dels tres llacs, a 19, 16 i 11,25 mm. El traçat de les vies canvia a l’interior i pot modificar la quantitat de túnels.

El visor assenyala els blocs o peces que superen quatre colors. Els projectes nous mantenen els colors i separen les combinacions de més de quatre bobines en lots propis. Els anteriors conserven l’assignació original. Pendent validar al laminador les plaques amb més de quatre filaments i comprovar els encaixos impresos.

## Continuïtat de la sorra i carenes obliqües · v31

Amb la llavor 43 de 8 × 24 a 70 mm, escala continental i densitats normals, les 61 peces amb sorra mantenen el color. Les unions de platja amb canvi de color passen de 14 a 0 de 54. El límit de quatre bobines es compleix a les 25 plaques, distribuïdes en 12 lots. Cal valorar el contrast entre prat i bosc quan comparteixen verd. Primeres carenes obliqües amb les vores de la 0.30. Pendent estendre el tractament als cims amb vies i cursos d’aigua.

## Costes en diagonal · v30

La costa pot passar pel mig de dos costats contigus. El perfil compartit és reversible i la variant només en modifica l’interior. La llavor 43 de 8 × 24 a 70 mm té 30 peces diagonals. La guia d’encaixos diferencia les vores noves amb una C. Pendent validar l’encaix imprès.

## Desembocadures de dues peces · v29

El delta comença a bifurcar-se a la plana i l’estuari s’eixampla abans de la junta. Els aiguamolls combinen basses i clapes baixes de vegetació. Les peces compatibles duen D o E a la base. Es manté la forma compacta quan cal preservar vies o altres formes del tram anterior. Pendent validar en una impressora els braços més estrets.

## Platges, cales i badies · v28

La costa amb dos passos oposats pot estendre una platja per diverses peces, també en vertical. Les variants comparteixen les vores de la v27. La prova digital de la llavor 43 cobreix els girs, la continuïtat de la sorra i els sòlids. Queda pendent provar les unions impreses.

## Densitats i costes · v27

Quatre controls independents per a les xarxes de Sorpresa. Les densitats són objectius subjectes al relleu. En peces modulars costaneres, cinc famílies de formes interiors mantenen els perfils compartits. Pendent de prova física dels illots més petits.

## Xarxes a Sorpresa · v26

Els cursos segueixen cotes de control iguals o decreixents, amb sortida al mar o a una plana del perímetre. Les poblacions se situen en peces de plana sense llera. Les carreteres prioritzen els passos baixos i travessen els rius en trams rectes. Poden quedar nuclis aïllats. La generació és esquemàtica i editable. Queden per explorar els ports de muntanya i les connexions entre illes.

## Cobertes, regions i colors · v25

La coberta dels túnels comparteix la pell del vessant. Sorpresa distribueix les cotes per regions i conserva les regles de les vores. La paleta automàtica avisa de les agrupacions per peça o bloc i permet protegir fins a quatre categories. Queda pendent la prova física de les boques i de la volta.

## Túnels de carretera · v24

- El detector compara la rasant amb el relleu previ al desmunt. Busca almenys 3 mm de traçat continu amb 2,35 mm de fondària a l’eix i un màxim de 3,15 mm o més. Manté la carretera i deixa com a mínim 0,9 mm de coberta vertical sobre la volta.
- La volta s’uneix als dos costats de la carretera amb una banda de triangles a cada costat. Es retiren les cares de contacte del sòlid i de la pell de roca. La boca i el paviment comparteixen geometria al visor, a l’STL i al 3MF.
- A l’illa regional de 5 cm, F4, F5, E6 i F6 tenen túnels. Les proves segueixen l’eix de boca a boca i comparen el volum monocolor amb la suma dels volums multicolor. Les vores es comparen amb les de la v23.
- Queda pendent la prova física. Els túnels no creuen les juntes de les peces. Les bifurcacions i els revolts que no deixen espai suficient per a la volta poden quedar a cel obert.

## Mida del tauler i paleta per peça · v23

- Els exemples de la capçalera generen taulers modulars actuals. Els documents anteriors es poden obrir des d’**Obre tauler**.
- De 4 a 24 peces per costat i 240 en total. El visor prepara els taulers grans en lots. La malla té 80, 96 o 112 intervals per costat i conserva el pas de 0,625 mm. La ranura es manté centrada i conserva les dimensions físiques.
- Els taulers nous parteixen de vuit colors i utilitzen fins a quatre filaments per bloc i projecte 3MF. Les combinacions incompatibles viatgen en projectes separats. L’opció manual conserva una sola paleta global.
- Queda pendent la prova física dels nous formats i dels canvis de bobines entre lots.

## Continuïtat dels boscos · v22

- A la junta es conserva el perfil de vegetació de la v21. Les clapes es desvien cap a l’interior i el límit altitudinal passa gradualment de la cota del tall a la del vessant. La capçada perd alçada només a l’últim tram, sense sobresortir.
- La serralada de 8 × 8 amb terrasses es comprova en les tres escales. Es comparen els perfils i el color de bosc de cada vora amb la v21, els girs compatibles i la continuïtat una mostra cap a dins. Queden pendents les proves físiques amb peces dels dos lots.

## Estanys en terrasses i límits dels boscos · v21

- Els nous taulers editables comencen en mode modular. Les vores del bosc segueixen un perfil reversible i la cota compartida. La llavor i la variant modulen l’interior.
- Cada grup connectat es desa com un llac independent. El traçat de l’aigua determina l’ordre dels grups. La conversió requereix cotes decreixents i aprofita un tram apte per a la cascada quan és possible.
- A la serralada de 8 × 8 es comproven les superfícies de 19, 16 i 11,25 mm, el salt d’E3, la sortida a 9 mm i els intercanvis amb gir a les tres escales. Queda pendent la prova física.

## Llacs de forma lliure · v20

- La selecció és un conjunt connexe de peces. Cada costat interior té riba a un extrem, un pas central o aigua de punta a punta. Només s’inunda un vèrtex si les quatre peces pertanyen al llac. Els contactes amb peces exteriors mantenen el perfil original.
- La làmina comuna ocupa un nivell normalitzat entre l’entrada més baixa i l’única sortida. L’exemple té set peces i dos afluents a D5. El tercer afluent opcional de F3 a F5 recalcula les cotes. Es verifiquen el desguàs de la malla, les variants, les rotacions i la reimpressió de la v19.
- Queden per estudiar els llacs sense sortida, els desguassos múltiples i els passos de vies sobre el llac. Les proves físiques dels nous encaixos queden pendents.

## Llac de muntanya i carenes obliqües · v19

- D6–E7 de la serralada modular comparteixen un vèrtex inundat i quatre perfils de riba reversibles. Una sola cota, triada entre els nivells de pas del riu, governa tota la làmina. La xarxa original permet desfer la conversió.
- Les variacions de riba i els plecs de la roca s’atenuen en arribar als encaixos. L’interior admet colls i carenes desplaçades respecte del centre.

## Circs, valls en U i estanys · v18

- Les noves formes modifiquen l’interior de la peça. Es mantenen els perfils i els codis de la v17 si es conserven la cota del terreny, les connexions i els nivells de pas del riu.
- L’exemple conserva la serralada de 8 × 8 de la llavor 42. A cada escala es comproven les 112 unions i es recorre la malla des de la sortida cap als tres estanys, sense permetre passos per terra, salts ni contrapendents. S’ha conservat la reimpressió dels taulers v17.
- Les ribes es generen a partir de l’eix del desguàs, la variant, la mida de la peça i l’escala. La mida mínima afavoreix la lectura a escala continental. Queda pendent verificar-la al laminador i en una impressió física.

## Rius modulars i alta muntanya · v17

- Les boques es fixen a 4,95, 5,85, 6,8, 9, 11,25, 14, 16, 19 o 21,5 mm. A cada connexió, entrada i sortida comparteixen cota, perfil de riba i amplada. El signe de carretera manté la via al mateix costat del riu quan es giren les peces. El nivell habitual de cada perfil s’omet al gravat.
- L’arrodoniment conserva l’ordre de les cotes. Un curs molt llarg o amb poc pendent pot tenir trams plans. A l’illa els 17 trams baixen. De les 13 unions, només tres porten una xifra de cota. Les 35 parelles anunciades encaixen en les tres escales. Abans n’encaixaven 29 de 55.
- El pic i la cresta afegeixen fins a 17 mm de relleu interior i conserven els quatre costats d’alta muntanya. No cal un cinquè tipus de vèrtex. Queden pendents la prova física i la lectura dels símbols a l’aula.

## Codis de relleu · v16

- Famílies de vora comunes a tots els taulers, amb números curts, dues ratlles per a la carretera i fletxes per al sentit del riu. La guia imprimeix les equivalències i les parelles específiques quan una família té diversos perfils.
- L’inventari distingeix la cerca per família de la comprovació d’una vora concreta. La comparació de malles ignora subdivisions col·lineals sense canvi de relleu, aigua ni via.
- Els codis antics es mantenen per poder reproduir les impressions de la v15. Cal provar la llegibilitat dels gravats nous i l’ús de la llegenda amb alumnes.

## Inventari de lots · v15

- Les peces modulars comparteixen codis de vuit xifres i un signe opcional. El codi curt ajuda a buscar. Per validar encaixos es comparen els perfils complets de la malla refinada i el sentit de l’aigua. Sense el perfil original la cerca per número és orientativa.
- L’inventari conserva JSON locals. Cada comparació assigna com a màxim una posició per peça del lot triat. La proposta de muntatge es descarrega en CSV. Les variants compatibles es poden desar com a tauler o imprimir per separat.
- Entre l’illa i el continent de llavor 42, tots dos de 8 × 8 a escala regional, s’aprofiten 12 peces alhora, 4 amb gir. Els gravats es comproven digitalment en STL i 3MF. Cal provar la llegibilitat en una primera capa real.

## Perfils compartits i girs · v14

- L’opció modular d’Illa, Conca i Aleatori comparteix cotes als vèrtexs i perfils reversibles als costats. Les boques dels rius tenen cota, amplada i sentit. A l’arxipèlag es poden combinar meitats d’illa.
- El comparador llegeix la malla refinada de cada peça. Comprova els quatre girs, incloses les vores d’aigua i de carretera. Es pot provar una substitució o una unió lateral i descarregar els codis del tauler. La prova al visor conserva la composició original.
- A l’illa 8 × 8, llavor 1, hi ha 11 parelles intercanviables entre les 29 peces de terra. A la regió de tres illes A1–D2 hi ha 7 parelles entre les 8 peces. S’obtenen 576 i 48 disposicions respectivament, inclosa l’original, si es conserva el perfil de cada posició i es compta cada permutació una sola vegada. Les unions amb connexions singulars poden tenir una única solució.

## Metròpolis i regions · v13

- `urban.js` organitza parcel·les segons l’escala, la jerarquia del nucli i el pendent. Conserva els passos d’aigua i els eixos principals. A G4 de l’illa, la ciutat de la v12 esdevé una metròpoli. F3 i B6 permeten comparar el mateix tipus de nucli entre versions.
- Les masies busquen un accés a la carretera de la mateixa peça. Els senders no afegeixen connexions entre veïns. Els girs entre costats contigus poden escurçar el traçat de carretera o de riu. Els ponts conserven la cerca de ribes i la geometria dels accessos.
- `zones.js` genera arxipèlags, planes i serralades en rectangles lliures. Es conserva el terreny base i es comproven l’encaix de les vores, el nombre d’illes i la recuperació de l’original. Les regions es poden substituir o retirar senceres.
- L’encaix físic és comú. La continuïtat del paisatge demana perfils compatibles, especialment quan es canvia d’ordre una peça que forma part d’una illa o d’una vall. Queda pendent indicar visualment quines peces ja impreses són compatibles i provar físicament els carrers fins.

## Accessos als ponts i detalls automàtics · v12

- La distància a l’eix de carretera convergeix cap a la secció recta de l’estrep. El tauler hereta l’amplada exacta de la via i les dues rampes hi arriben amb la mateixa cota.
- L’illa 8 × 8 de llavor 1 conserva els ponts de B4, F5 i D7 a les tres escales. Es comproven digitalment els 18 accessos, el pas d’aigua, les vores, els sòlids i la reproducció de la v11.
- En local, `details.js` cerca traçats i replans amb una llavor per peça i tipus de detall. Cada mostra nova d’un torrent ha de poder desaiguar fins a la boca per arestes de la malla. Els detalls es queden dins la tessel·la.
- La simbologia continental prioritza nuclis compactes i vies de 0,9 mm. Queda pendent la prova física dels traços fins i dels accessos als ponts.

## Contorns i capes d’impressió · v11

Cada tram de via té una línia central i una rasant. La distància al tram i l’amplada escollida per a l’escala determinen els dos marges. La vegetació i els canvis de coberta es retallen dins dels triangles. Els ponts mantenen els estreps i el pas inferior. L’amplada del tauler encara depèn de la malla a l’entrada del pont.

El visor genera una malla per tipus amb normals pròpies. El 3MF multicolor tanca cada capa per separat i li assigna un filament. Les capes comparteixen superfície de contacte amb el nucli i l’STL manté una sola pell exterior. Les proves de l’illa inclouen les unions, els vèrtexs del visor i els volums exportats. Queda pendent la prova física dels perfils fins.

## Ribes i capçades · v10

Quan els dos extrems d’una aresta corresponen a terra i aigua, el generador localitza la riba per bisecció i hi afegeix dos punts a la mateixa cota. El canvi de filament queda entre aquests punts. Un braç d’aigua que no arribi a cap mostra de la malla inicial encara pot quedar fora del model.

A escala local, les capçades es tornen a mostrejar a mig pas de malla. Els mateixos punts s’incorporen a la paret lateral de la peça. Les proves comparen totes les unions de l’illa de 8 × 8 en les tres escales i conserven una empremta dels STL locals de la v9. Queda pendent comprovar al laminador els braços més estrets i la separació de les capçades.

## Escala del paisatge i filaments · v9

Illa, Conca i Aleatori mantenen les connexions escollides i una malla de 80 intervals per costat. La freqüència de les carenes augmenta amb l’extensió representada. L’amplada de les valls i les irregularitats de la llera depenen de l’escala. A les confluències els afluents giren cap a la sortida. El traçat viari prioritza els creuaments curts per evitar passos repetits sobre un meandre.

El bosc es calcula en coordenades globals i pot travessar la vora de dues peces. Les capçades arrodonides de cotes baixes donen pas a formes còniques en altura. A escala continental el bosc es representa amb una textura contínua. La neu és una convenció visual del paisatge inventat. Les alçades dels arbres són exagerades.

El JSON pot incloure una paleta d’un a vuit filaments i vuit assignacions. Es comproven la coincidència del volum amb les diferents paletes, l’assignació del pont, les vores, les cotes d’aigua i la recuperació dels taulers antics. Queda pendent validar al laminador el comportament dels detalls fins i el cost dels canvis de color.

## Ponts sobre els rius · v8

La intersecció de la calçada amb la màscara d’aigua determina l’emplaçament. El generador redreça la via segons l’eix dominant i busca dues ribes seques a tota l’amplada del tauler. El límit de llum és de 12 mm. Si el pas arriba a una vora, se solapa amb un altre pont o es desvia massa, es conserva el gual. El tauler de 0,96 mm de gruix deixa com a mínim 1 mm sobre la mostra d’aigua més alta. Les rampes arriben amb tangent horitzontal.

El visor, l’STL i la pell del filament de terra del 3MF comparteixen els vèrtexs dels estreps. La prova d’Illa verifica els tres ponts a les tres escales, la cota i el material de tota l’aigua, el volum en tots dos formats i la reimpressió dels guals v7. Queden pendents el laminat i la resistència física dels trams sense suport.

## Escala i connexions viàries · v7

A Illa, Conca i Aleatori es desa l’escala, la llista de connexions entre parelles de peces i la classe dels nuclis. Les vies comparteixen un únic pas per costat. La cota i la posició del pas depenen de la vora comuna, recorreguda sempre en el mateix sentit geogràfic. A l’interior, els braços arriben al mateix nus amb transicions arrodonides. Els cursos d’aigua tenen prioritat als guals. Es reserven les calçades i els edificis abans de plantar els arbres.

| Escala horitzontal | Calçada nominal | Poble / ciutat, màxim de volums | Alçada de la vegetació respecte de la local |
| --- | ---: | ---: | ---: |
| 1:40.000 | 2,90 mm | 7 / 14 | 100 % |
| 1:200.000 | 2,00 mm | 5 / 10 | 69 % |
| 1:1.000.000 | 1,36 mm | 2 / 4 | 32 % |

El cabal és esquemàtic. Cada tram rep la longitud del camí més llarg aigües amunt en peces, el nombre de fonts tributàries i la cota de sortida. L’amplada creix amb aquestes aportacions i amb el descens, amb un mínim de traç i un màxim per evitar que el riu ocupi tota la peça. L’estuari conserva un eixamplament específic. Les capçaleres es poden editar independentment.

Les proves comproven les unions d’Illa i Conca a les tres escales, una cruïlla de quatre braços, passos d’aigua, el mateix relleu per peça i per bloc, els volums del 3MF i la recuperació de composicions. Cal validar físicament els detalls més fins, en especial a escala continental.

## Sortides de vall i acabats · v6

Una conca pot sortir per qualsevol costat exterior d’una peça de terra. A les cantonades es desa el costat escollit. El perfil de vall acaba a 5,25, 10 o 14,5 mm segons la classe de terreny de l’última peça. El perfil de curs baix acaba a 4,60 mm. El càlcul remunta la xarxa des de la sortida, amb una cota comuna als afluents i un límit de 21,5 mm a les capçaleres. Les proves remunten també la malla mostrejada des de cadascuna de les quatre vores.

Les capçades es generen a partir de la llavor, la posició i la variant. Les vores i els punts d’aigua es mantenen lliures. Els taulers clàssics v1–v4 poden afegir els acabats opcionals v1. Els taulers v5 mantenen la forma i passen a v6 en afegir un acabat o una sortida lateral.

El 3MF reparteix cada bloc entre un nucli i una cobertura de 0,56 mm. Cada volum té assignat un sol filament. Les proves comproven les arestes orientades dels sòlids, el volum en relació amb l’STL i la distribució de plaques. A la vista de preparació de Bambu Studio s’han comprovat les quatre plaques i els quatre colors de l’illa en blocs. Queda pendent revisar l’avís d’objectes aïllats al laminat i fer una prova física.

## Paisatges editables i conques independents · v5

**Illa**, **Conca** i **Aleatori** utilitzen una cota de control al centre de cada peça. La interpolació i les irregularitats de la costa es calculen en coordenades globals. L’usuari pot pintar mar, plana, muntanya o alta muntanya. El tauler aleatori admet de 4 a 12 peces per eix i pot quedar obert cap a terra. El mode sorpresa determina la família a partir de la llavor.

Cada riu principal acaba en una peça d’aigua que té un camí de mar fins al perímetre, sense passos en diagonal. Els afluents acaben en un curs existent. La xarxa es resol des de cada desembocadura per separat. Els canvis de desnivell en una conca mantenen les cotes de les altres. El terreny de les peces veïnes sí que pot canviar per mantenir la continuïtat.

La desembocadura simple té un sol canal. L’estuari eixampla l’últim tram i el delta estén una plana de sediments amb tres braços. Fins a la v28 la bifurcació es limita a la peça de desembocadura. Les formes són didàctiques, sense simulació de marees ni transport físic de sediments.

L’exemple d’illa té 64 peces. Una conca amb afluent baixa cap a A4 i tres cursos més arriben a E1, H5 i D8. Les proves remunten la malla des de la mar exterior, comparen vèrtexs i materials a les unions i comproven els tres canals dels deltes en les quatre orientacions.

**Exportació per regions.** El ZIP agrupa blocs rectangulars de fins a 4 × 4 peces. El tall comença al nord-oest i els blocs dels extrems s’escurcen si cal. El solc opcional s’atura a l’aigua. La compatibilitat de les ranures, la tolerància d’impressió i les mides útils de placa requereixen comprovació física.

## Referència dels JSON v4 · Conca de muntanya a mar

La conca editable v4 ocupa 6 × 4 peces. Els traçats comencen en una peça de terra i avancen per costats contigus. El curs principal acaba en una de les quatre peces de costa de la columna F. Cada afluent acaba a la primera peça d’un curs existent. D’aquesta manera cada tram té una única sortida i no es formen cicles. Les bifurcacions aigües avall, els deltes i les desembocadures múltiples queden pendents.

El càlcul arrenca al mar, a 4,4 mm de la base. Reserva 0,55 mm per a la desembocadura, reparteix el desnivell restant segons el recorregut més llarg ponderat i limita la capçalera a 21,5 mm. Els trams de cascada concentren el desnivell en una distància curta. Els estanys i embassaments mantenen plana la làmina d’aigua. L’embassament encara no incorpora una presa. L’amplada creix amb la longitud del curs i el nombre de capçaleres que hi aboquen aigua.

Les dues peces de cada pas comparteixen posició, cota i amplada. Els canvis de traçat o de salt poden afectar altres peces i el relleu veí. El solc opcional dels blocs s’interromp a l’aigua. El JSON v4 desa els camins ordenats, els tipus i les variants. El motor torna a calcular les cotes en obrir-lo.

Les proves digitals comparen les vores i els materials i remunten la malla des del mar, sense baixar ni travessar terra, fins a tots els passos, confluències i capçaleres. Inclouen xarxes amb girs cap a l’oest, confluències de tres braços i afluents d’afluents. Aquesta comprovació acredita continuïtat geomètrica. No simula el comportament de l’aigua real sobre una impressió.

### Referència dels JSON v3

La conca fixa de la beta 0.3 es recupera amb les cotes originals. Dibuixar-hi un curs o afegir-hi un afluent la converteix a v4. Es pot desfer la conversió durant la sessió.

| Peça | Accident | Cotes de l’aigua des de la base, en mm |
| --- | --- | --- |
| A1 | Estany de capçalera | 21,5 → 20,6 |
| B1 | Cascada | 20,6 → 15,8 |
| B2 | Estany petit | 15,8 → 15,5 → 14,8 |
| C2 | Embassament | 14,8 → 11,8 → 11,25 |
| A4, B4, B3 | Estany, torrent i afluent | 17,6 → 16,65 → 12,35 → 10,15 |
| C3 | Confluència | 11,25 i 10,15 → 8,3 → 7,65 |
| D3 i E3 | Meandres | 7,65 → 6,55 → 4,95 |
| F3 | Desembocadura | 4,95 → 4,4 |

## Properes famílies i proves

1. **Aigua i costa.** Explorar cordons litorals i planes deltaiques amb més de dues peces.
2. **Muntanya.** Vall fluvial en V, circ glacial, altiplà, congost, carena contínua i volcà. Per a cingleres verticals o balmes caldrà geometria addicional. El perfil actual admet pendents forts i una sola cota per punt.
3. **Variació i intercanvi.** Comptabilitzar impressions parcials i diverses còpies d’una mateixa peça. Combinar lots en un sol muntatge, validar buits amb diverses veïnes i conservar disposicions lliures.
4. **Impressió i paisatge.** Comprovar al laminador la cobertura de color en vessants abruptes, la torre de purga i els encaixos de les peces soltes. Estudiar ponts oblics i entre peces, accessos de les masies i altres formes d’arbre.
5. **Safates i lots.** Validar físicament la safata S1 amb el bloc B1 i les peces soltes.

Amb costat L, joc lateral j per banda i separador s, N cel·les ocupen N × (L + 2j + s) mm. Amb joc de 0,1 mm i separador d’1 mm, 4 × 4 de 50 mm fan 204,8 mm i 3 × 3 de 70 mm fan 213,6 mm. Cal tenir en compte el marge de placa i dividir el lot quan calgui.
