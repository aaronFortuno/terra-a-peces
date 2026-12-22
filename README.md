# Terra a peces · Beta 0.64

## Cost de filament

A **Impressió → Estima el cost** pots pressupostar el tauler o la peça o el bloc que tens seleccionat. També hi ha accés des de **Lot a mida** i **Món immens**. El navegador recorda els ajustos localment. No cal exportar ni enviar dades.

El càlcul parteix del volum de la malla i de l’àrea exterior. Multipliquem l’àrea pel gruix mitjà de parets, tapa i fons, amb el volum sòlid com a màxim. Al volum restant hi apliquem el percentatge de farciment. Convertim els mm³ de plàstic a cm³ i els multipliquem per la densitat. La purga és un percentatge addicional sobre els grams nets de les peces. Per imprimir en un sol color posa-la a zero. El preu per kg és comú a tots els materials.

Les safates es calculen amb la mida de les peces del tauler i els ajustos de **Safates modulars**. Es redueixen els mòduls de la darrera fila o columna quan cal. Si exclous tessel·les del lot general, les safates continuen cobrint tot el tauler. Per a un lot lliure suposem una distribució compacta.

És una aproximació. Els blocs es pressuposten sumant tessel·les individuals i a Món immens s’utilitza el relleu simplificat. Les unions internes entre materials, els solapaments de parets i les trajectòries reals del laminador poden variar el consum. No s’hi inclouen connectors, suports, energia ni temps.

## Món immens

A **Nou tauler**, activa **Món immens**. Tria entre 4 i 64 peces per costat, fins a 4.096 en total. El paisatge, la llavor, l’escala, la mida de peça i les densitats de Sorpresa es decideixen abans de generar. El taller habitual manté el límit de 240 peces per editar, barrejar i planificar plaques automàtiques.

- El visor allibera les malles del taller i carrega una aproximació del paisatge per blocs. El traçat de les vies i els nuclis és esquemàtic i alguns detalls fins no hi són visibles. Acosta-t’hi amb el zoom o selecciona una peça i prem **Amplia la zona**. El centre de la vista carrega fins a nou peces amb la malla completa i les allibera quan t’allunyes. **Vista general** recupera l’enquadrament.
- El marc taronja identifica la zona d’impressió. Pots triar 1 × 1, 2 × 2 o 3 × 3. A les vores el marc es desplaça cap endins. El 3MF es genera a resolució completa directament de la recepta i conté peces independents en una placa, amb la capacitat de colors del taller. Els colors es poden agrupar respecte del paisatge del visor.
- **Desa** conserva al JSON la recepta del món. **Obre** la regenera al mateix mode. Per localitzar una peça conserva també la columna i la fila del sector. Les referències X de les peces grans no reconstrueixen el món per si soles. **Torna al taller** conserva el tauler que editaves abans.

### Prova de memòria de la beta 0.63

Prova local amb Chrome sense interfície, a 1.320 × 860 i amb peces de 70 mm. Tret de l’illa inicial, els taulers són de Sorpresa a escala regional, llavor 42 i densitats normals. Les mesures són mostres de la memòria privada del procés de renderització de Chrome després de recollir memòria, en MB decimals. No inclouen el procés gràfic ni mesuren el pic durant l’exportació.

| Tauler | Taller 0.62 | Taller 0.63 | Món immens 0.63, vista general |
| --- | ---: | ---: | ---: |
| Illa 8 × 8 | 159 MB | 132 MB | — |
| 8 × 24 | 371 MB | 293 MB | — |
| 30 × 50 | — | — | 111 MB |
| 64 × 64 | — | — | 145 MB |

El temps fins a tenir totes les peces visibles va ser d’1,6 s i 6,3 s respectivament per als dos mons grans. En un 64 × 64, els buffers del fil principal van passar de 13 a 23 MB en ampliar i van tornar a 13 MB en recuperar la vista general. Els resultats varien amb l’equip i la llavor.

## Completar, pintar i llegir el tauler

- **Barreja → Afegeix peces** mostra un + a cada posició lliure amb alguna veïna. Els més foscos toquen dues peces o més. Cada proposta conserva les peces originals i en comprova els perfils físics girats i el sentit de l’aigua. Si els vèrtexs, les lleres o els encaixos són incompatibles, es manté el buit.
- Amb un clic a **+**, la peça s’afegeix a la barreja i a l’inventari local. Les fletxes permeten canviar el disseny i recuperar l’anterior mentre la peça està seleccionada. La creu la retira. Prem el ✓ per seleccionar-la, retirar-la o excloure-la del lot de noves peces. El límit de 240 només afecta el tauler rectangular original. En sortir o tornar a barrejar es conserva cada peça acceptada a l’inventari, però es perd la disposició lliure.
- A **Encaixos i inventari**, el codi J de 12 caràcters reconstrueix la peça de context sense el tauler original. El codi portàtil conserva també la paleta i la base. Des d’aquí pots imprimir en STL o 3MF i retirar una peça d’un lot desat. L’exclusió de la impressió del tauler actual és independent i es fa a **Descarrega → Tot el tauler**, amb agrupació 1 × 1. La selecció es reinicia quan canvies de tauler o de dimensions.
- El **Pinzell** permet afavorir el bosc, obrir prats o posar camps als terrenys aptes de cada peça. **Natural** recupera la coberta automàtica. Els conreus pintats poden afegir el color de la sorra encara que superi el pressupost automàtic. Els marges, pendents, lleres i construccions limiten l’espai útil.
- **Cotes** mostra les altures des de la base en mm sobre la maqueta, en perspectiva o des de dalt, també durant la barreja. Filtra l’aigua o les carreteres, amplia el relleu i toca un punt per veure’n la cota. Torna a prémer **Cotes** per recuperar els colors anteriors. En un pont pots consultar el tauler i l’aigua. Les corbes de nivell estan separades 2 mm.

[Taller de geografia](https://terra.ortogra.fi/) per inventar paisatges a l’aula. Les formes del relleu es generen al navegador. No cal cap compte ni es consulta cartografia real.

A **Exemples** trobaràs els sis paisatges de partida i podràs tornar al teu tauler durant la sessió. Obre **Dunes i desert** per veure un exemple de plana àrida. A **Nou tauler → Sorpresa**, si la llavor dona un clima sec i hi ha prou espai lliure a l’interior, el croquis mostra la sorra en groc i el desert rocós en ocre. Pots retocar cada peça amb el pinzell.

Als taulers nous, les peces del voltant del desert tenen prats oberts i mates baixes. Si hi afegeixes o treus dunes amb el pinzell, les clarianes es desplacen amb el límit de la sorra. La franja aprofita els materials de prat, bosc i terra. Els taulers antics conserven el seu generador per poder reimprimir les peces.

Prem **?** a la capçalera per obrir **Com funciona?**. Tria una vora de la peça seleccionada i compara’n el codi i el perfil amb els de la veïna. Si el costat queda lliure, el diagrama indica quina parella has de buscar. La pestanya **Cotes i carenes** explica les alçades de referència i com enllaçar crestes.

## On és cada eina?

La primera vegada pots fer una visita guiada. Les instruccions apareixen a baix i treballes sobre el tauler real. Una marca ✓ indica que has provat l’acció. Al pas 5, canvia el costat de la peça i l’escala en l’ordre que vulguis. Toca el títol del pas per tornar a veure els controls. Pots saltar passos o tancar la guia sense perdre les edicions. Per repetir-la, prem **Guia** al peu del taller.

En pantalles de 1.240 píxels o més, el taller d’edició queda a l’esquerra i la impressió a la dreta. En pantalles més petites, usa **Edita** i **Imprimeix** per canviar de panell sense perdre la vista.

- **Edita el paisatge** agrupa el pinzell, les regions, les vies, els rius i els afluents. **Desfés** recupera l’edició anterior.
- **Forma de la peça** permet triar variants i poblacions o editar la regió seleccionada.
- **Mida, escala i capes** controla les dimensions, l’escala, la vegetació, els ponts, els túnels i els detalls locals.
- **Encaixos i inventari** permet provar peces compatibles i gestionar el mode modular.
- **Colors i materials** configura la impressora i els filaments. A **Descarrega** pots preparar un **Lot a mida** en una sola placa 3MF, **Tot el tauler** en 3MF o ZIP, o **Peça o bloc** en STL i, per als blocs de safata de 2 × 2, també en 3MF multicolor.

## Dibuixa sobre la maqueta

Toca una peça al visor o al mapa lateral. Les fletxes que apareixen al costat de la peça canvien la variant sense modificar les vores compartides. El codi del centre obre **Forma de la peça**. En una peça sense variants només veuràs el codi. Toca fora del tauler o prem **Esc** per apartar aquests controls.

Els tres botons del visor permeten tornar a la perspectiva, mirar el tauler des de dalt i separar les peces. Per imprimir, tria **Tot el tauler** o **Peça o bloc**. A **Agrupa en blocs** pots ajuntar diverses tessel·les abans de descarregar el conjunt.

Tria **Edita el paisatge → Pinzell**. Arrossega **Mar** per obrir una badia o combina **Dunes** i **Desert rocós** per crear un paisatge àrid amb vores de plana. El ressaltat anticipa els canvis. Les peces vermelles es conserven. En pantalles grans pots moure la paleta pel títol. En pantalles petites la trobaràs sota el visor.

Amb el pinzell obert, el botó principal pinta i la càmera deixa de girar. **Esc** durant el gest el cancel·la. En deixar anar el punter, **Desfés** recupera tota la passada. **Fet** o **Esc** tanquen la paleta. Per dibuixar relleu, rius i vies pots arrossegar amb el dit, el llapis o el ratolí al visor i al mapa. **Des de dalt** facilita els traços llargs.

Amb **Nou riu**, arrossega des d’una peça de terra fins al mar. Si aixeques el dit abans, reprèn el curs des de l’última peça. A la vora també el pots fer sortir del mapa. Amb **Afluent** acaba en una llera existent o en un llac connectat. El càlcul de les cotes es fa en completar el curs.

## Cinc accidents al tauler Relleus

Obre **Relleus** per explorar 48 peces de 7 cm a escala regional. El selector **Explora els accidents…** enquadra cada forma. A F1 hi ha el volcà i a G2 l’altiplà. Des de la capçalera a H5, l’aigua passa per la vall en V de G5 i el congost de F5 a C5.

- **Fiord**. A **Regió**, marca dues cantonades d’un rectangle de 2 × 3 peces o més. Inclou una peça de mar amb sortida a mar obert en un extrem i allarga el rectangle cap a terra. El taller orienta la llengua de mar cap al massís i pot obrir un segon braç quan hi ha prou amplada. A l’exemple ocupa B1–E3.
- **Congost fluvial**. Envolta almenys dues peces consecutives d’un mateix riu. Inclou terra als costats per donar espai als vessants, com a C4–F6. Es mantenen la llera i les cotes. La G de la guia d’encaixos identifica els passos interiors entre parets de roca.

Totes dues opcions requereixen peces modulars, sense nuclis ni vies dins la selecció. Els fiords no admeten rius i els congostos necessiten un tram terrestre sense estanys ni desembocadures. El pinzell manté la vall en V per a peces soltes. Els fiords i els congostos antics d’una sola peça es conserven en obrir fitxers desats.

## Construeix un paisatge amb peces intercanviables

**Barreja** (fletxes creuades al visor) permet provar altres muntatges amb les mateixes tessel·les modulars individuals. Atura l’animació amb **Pausa**, mou el control per tornar a un pas o prem **Ves al final**. **Guia de muntatge** mostra la referència de cada peça al tauler original directament sobre el visor. Amplia la zona que t’interessi per separar les etiquetes. Per exemple, B4→ indica que cal girar la peça B4 un quart de volta en sentit horari. **Repeteix** torna a muntar la mateixa proposta i **Torna a barrejar** en busca una altra.

El visor només trasllada les peces i les gira en quarts de volta. Comprova les vores que queden en contacte, incloent-hi les cotes, els passos de carretera i el sentit de l’aigua. Al contorn lliure hi poden acabar vies i rius. La cerca és limitada i pot no trobar cap alternativa si els encaixos són molt restrictius. **Torna a l’original** o la tecla Esc recuperen l’edició. Si estàs consultant les cotes, el primer Esc tanca aquesta vista. La barreja no modifica el JSON del tauler original. Les peces creades amb **Afegeix peces** es poden imprimir en un lot separat. La prova pressuposa peces soltes d’1 × 1.

Els nous taulers editables ja tenen **Peces modulars** activat a **Encaixos i inventari**. Els projectes desats conserven la tria original. La costa, la plana i la muntanya comparteixen perfils de vora. L’interior de cada peça conserva el seu propi relleu. Canviar aquest ajust modifica la geometria. Conserva el JSON i imprimeix en blocs d’**1 × 1**. Amb l’opció desactivada es conserva el paisatge natural.

1. Obre **Comprova encaixos** i selecciona B4 a l’illa. En l’opció de quatre costats, gira D7 90° en sentit horari per posar-la a B4 i B4 270° per posar-la a D7. **Prova al visor** permet comparar el resultat i tornar a l’original. La prova és temporal i les descàrregues conserven la disposició de partida.
2. Per inventar un altre mapa, tria només un costat. A l’est de B4 pots col·locar C4 tal com està o F5 girada 180°. Aquí es comprova únicament la unió entre aquestes dues peces. Per completar un buit cal que coincideixin totes les vores que toquen les veïnes.
3. Prova **Converteix** amb tres illes al rectangle A1–D2. Canvia les meitats de les illes mantenint les connexions amb la costa de fora de la regió.
4. Descarrega la **guia d’encaixos** del tauler. Inclou la llegenda dels perfils que hi apareixen i les parelles que necessiten una cota específica.

### Com es llegeix una peça

Gira la peça de cap per avall amb la vora que vols llegir a baix. Els codis identifiquen famílies de relleu. Quan els dos costats s’ajunten, l’esquerra d’un ha de coincidir amb la dreta de l’altre.

| Si hi veus | Busca | Què continua |
| --- | --- | --- |
| 1 | 1 | Mar |
| 2 | 3 | Mar a l’esquerra amb mar a la dreta |
| 4 | 4 | Plana |
| 5 | 6 | De plana a muntanya i a l’inrevés |
| 7 | 7 | Muntanya |
| 8 | 9 | De muntanya a cim i a l’inrevés |
| 10 | 10 | Cim |
| 7A | 7A | Coll alpí amb extrems de muntanya |
| 8A | 9A | Coll alpí entre muntanya i alta muntanya |
| 4= | 4= | Carretera de plana |
| 4=P | 4=P | Accés a un pont marítim en una vora de plana |
| 4=← | 4=→ | Carretera costanera amb pas lateral a un quart de la vora |
| 4↓ | 4↑ | Sortida i entrada d’un riu de plana |
| 4↓1 | 4↑1 | Riu de plana prop del mar |
| 7↓7 | 7↑7 | Riu de muntanya a una cota més alta |

**Rius modulars des de la 0.17.** Busca la parella de relleu, conserva el signe de carretera si n’hi ha i gira la fletxa. La xifra de després de la fletxa ha de coincidir o faltar a totes dues vores. No cal saber quants mil·límetres representa. A l’illa, per exemple, l’est de B4 rep un 4↓ i l’oest envia un 4↓1 cap al delta. Amb lots antics, prem la vora concreta a l’inventari per comparar-ne els perfils.

## Construeix una serralada

A **Llac alpí** (llavor 42), segueix la carena B3–B4–B5. En taulers modulars nous (generador 42), pinta **Cresta alpina** en peces contigües i intercala un **Pic alpí**. Cada vora lliure entre dues crestes o entre una cresta i un pic forma un coll de 27 mm marcat amb **A**. Els rius, les carreteres i les regions especials tenen prioritat. Un pic aïllat conserva les vores d’alta muntanya i pot arribar a uns 46 mm. Pinta **Alta muntanya** per recuperar el relleu ordinari. Canviar el nivell d’una peça o afegir o treure un coll modifica també els contactes de les veïnes.

**Estanys en terrasses.** A **Terrasses** trobaràs la mateixa serralada amb tres llacs de 2, 3 i 5 peces. El primer és a 19 mm, la cascada d’E3 baixa fins al de 16 mm i el riu recull dos afluents abans de l’últim llac, a 11,25 mm. El desguàs surt per D8 a 9 mm.

Per fer-ne de nous, traça un riu i obre **Regió → Estanys en terrasses**. Marca dos grups o més al llarg del curs, amb almenys dues peces de muntanya unides per un costat a cada grup i una peça de riu lliure entre grups. Pots marcar-los en qualsevol ordre. L’editor comprova que cada llac desguassi cap al següent, conserva els salts existents i busca un tram de riu amb prou pendent per fer-hi una cascada. Pots editar cada llac per separat.

**Sorpresa.** Des de la v25, el generador combina planes i massissos amb costa o interior segons la llavor. Treballa en distàncies de peces perquè els taulers allargats puguin contenir diverses regions. Per reproduir un exemple, tria 8 × 24, 70 mm, escala continental i llavor 43.

**Boscos.** Les peces modulars de la 0.22 mantenen els punts de contacte del bosc de la 0.21, també quan les gires. Cap a l’interior, els límits de les clapes es corben i les capçades s’acosten més al tall. Per comparar les dues versions, obre una còpia del tauler de la 0.21 i tria **Encaixos i inventari → Actualitza el relleu a la 0.36**. Si vols reimprimir una peça idèntica, conserva el JSON original. La continuïtat del color amb lots anteriors a la 0.21 pot variar.

**Segueix el desguàs de l’exemple de llac únic.** Els estanys de D4 i C5 són a 21 mm de la base. Els dos afluents entren per costats diferents de D5 a 19 mm i alimenten un llac de set peces a 16 mm. La sortida de D7 a D8 és a 11,25 mm i el riu arriba al límit del tauler a 9 mm. La llavor 42 d’**Nou tauler** reprodueix el massís inicial. Per obtenir també la conca, obre l’exemple o desa el seu JSON.

**Canvia les ribes.** A **Comprova encaixos**, intercanvia F5 i C7 amb un gir de 180° de cada peça. També pots canviar la riba amb les fletxes de variant. A la base, la L marca l’aigua, el dígit indica la cota del llac segons l’escala dels rius i el signe opcional indica un cim (+) o una plana (−) a l’extrem de terra. Ajunta cada codi amb el seu invers. **L7** encaixa amb **7L**, **7L7** marca un pas central i **L7L** una junta tota d’aigua.

**Crea un llac.** Activa **Peces modulars** i traça un riu. A **Regió → Llac de muntanya**, marca una a una les peces de muntanya o alta muntanya sense vies ni nuclis. Calen dues peces o més unides per un costat, almenys una entrada i una única sortida. Pots fer braços, entrants i fins i tot deixar una illa seca al centre. Toca de nou una peça per retirar-la. La selecció taronja mostra el contorn abans d’aplicar el canvi. Per modificar-lo després, selecciona una peça del llac i obre de nou **Converteix una regió**. Per recuperar el curs anterior, tria **Recupera el terreny original**. Per intercanviar peces impreses, exporta-les en blocs d’1 × 1.

**Afegeix un afluent.** Amb **Afluent**, comença en una peça lliure i acaba en qualsevol riba d’un llac de forma lliure. Es calcula un recorregut intern fins a la xarxa perquè el curs segueixi connectat en retirar el llac. El nivell de l’aigua es recalcula amb la conca. A l’exemple, prova F3 → F4 → F5. Els JSON antics mantenen els llacs de quatre peces. Per editar-ne el contorn, actualitza el relleu a la 0.33 i obre la regió.

**Crea una vall.** A **Pinzell**, pinta una **Vall glacial**, un **Circ glacial** o un **Estany alpí**. Aquestes formes respecten el nivell de muntanya o alta muntanya existent. En altres terrenys la peça passa a muntanya. El fons de la vall segueix el riu i un circ s’obre cap a la sortida. Sense curs, un estany queda tancat. Traça un **Nou riu** des de l’estany fins al mar o a una vora, o un **Afluent** fins a un curs existent. La cota es recalcula amb la de la conca. També pots convertir un tram de muntanya en estany des de **Forma de la peça**.

**Compara les escales.** La forma varia segons la sortida i la variant. A **Forma de la peça** pots consultar la longitud orientativa. A E4 de l’illa, la llargada de referència és de 13,9 mm en escala local, 6,7 mm en regional i 4 mm en continental. En aquesta última, els estanys petits es representen ampliats per conservar el traç d’aigua a la impressió.

A **Impressió 3MF**, el mode automàtic reserva el blanc per a la neu quan la peça en té. Pots canviar-lo a **Colors i materials**.

## Camps de conreu

A **Mida, escala i capes → Detalls automàtics → Camps de conreu**, activa o desactiva les parcel·les de les planes. El taller reserva terreny al voltant de les vores, les vies, els edificis, els boscos i l’aigua. Els solcs tenen fins a 0,215 mm d’alçària. Els camps comparteixen el material de **Terra i base** amb la sorra. Si afegir-lo supera la capacitat configurada, la peça es queda sense camps. A escala regional són més petits i menys freqüents. A escala continental s’ometen.

## Reimprimeix una peça amb el codi central

1. Obre **Encaixos i inventari → Codi i inventari de peces**. Llegeix les files de la base d’esquerra a dreta, començant per dalt, amb la ratlla sota el text.
2. Escriu **FV2F7** i prem **Reconstrueix**. Veuràs A15 del tauler Sorpresa de 8 × 24 amb llavor 43, escala local i costat de 70 mm. Funciona sense tenir el tauler ni cap lot desat.
3. Prem **Baixa l’STL** o **Obre al taller**. Per limitar la memòria, el taller obre la peça amb una finestra de 4 × 4 i conserva les dades de l’entorn. La lletra i el número de la casella poden canviar.

El taller agrupa el codi tal com es llegeix a la base. Pots introduir-lo seguit, amb espais o amb guionets. Els codis curts de cinc signes es mantenen. Per exemple, **35R69 UK5XJ** reconstrueix l’E6 de Sorpresa de 9 × 9, llavor 43, escala local i costat de 70 mm. Pots provar-ho en un altre navegador sense carregar el tauler.

Els taulers nous de la revisió 47 fan servir el format compacte. Amb les llavors proposades (0–2047), les peces generades sense variants manuals ocupen cinc signes o dues files de cinc. Les configuracions que en necessiten dotze es graven en tres files de quatre. Algunes combinacions de llavor gran, estil, densitats i variants necessiten fins a quinze signes (5 + 5 + 5). S’admeten llavors fins a 4294967295.

Els taulers desats conserven el gravat anterior. En un tauler de la revisió 47 pots triar **Descarrega → Base i gravat → Actualitza els codis al format compacte**. El relleu es manté. Per exemple, el codi antic **ADE7WGTHPHF** també continua funcionant.

Les **sis posicions amb X inicial** són una referència d’inventari per a peces editades o antigues. En aquest cas, prem **Copia el codi portàtil** abans de canviar de dispositiu. Enganxa el text complet que comença per **TP1:** al mateix camp. Inclou el tauler comprimit amb les edicions, també quan vols transferir una paleta personalitzada. Es processa al navegador. No cal importar cap inventari per llegir-lo.

## Reutilitza peces d’altres taulers

1. A l’illa modular, ves a **Encaixos i inventari → Codi i inventari de peces → Desa el tauler com a lot**. També pots afegir tot el joc després de descarregar les peces individuals en ZIP o 3MF. Cada lot representa un exemplar de cada peça. **Exporta l’inventari** en desa una còpia JSON. **Importa tauler o inventari** afegeix els lots sense substituir els que ja tens ni repetir-ne d’idèntics.
2. Genera un tauler **Nou tauler** de 8 × 8, paisatge **Sorpresa**, escala regional, llavor **42**, amb **Peces modulars**. A l’inventari, selecciona el lot de l’illa i **Reutilitza al tauler actual**. La guia CSV indica quines peces hi encaixen alhora, on van i quant cal girar-les en sentit horari. La compatibilitat correspon a les vores. L’interior pot canviar.
3. Per construir lliurement, tria **Continua un costat**. Selecciona una família per explorar les opcions o prem una vora per comprovar el perfil complet. Per exemple, l’est de B3 té un 4 de plana. El sud de B3 i el nord de B4 tenen un 4= de carretera. També pots cercar pels quatre costats de la peça seleccionada.
4. **Genera una variant** cerca entre les formes disponibles una geometria interior diferent amb els quatre costats originals. Pots baixar-ne l’STL o conservar el JSON del tauler modificat. El lot original es manté intacte.

A **Descarrega → Base i gravat · 1 × 1**, les peces noves tenen la base plana per a safata (S1). Per jugar sense safata, activa **Papallones** (P1) i baixa el connector flexible A. Es col·loca per sota entre dues peces contigües. Comença provant-ne una unió amb supervisió adulta. Les ranures són les mateixes que a les safates i l’ajust físic depèn de la impressora.

Les peces modulars individuals porten només el codi central, gravat a 0,4 mm. Les referències de vora es mantenen al taller i a la guia. El codi curt identifica el paisatge. Per conservar també l’acabat de la base, desa la composició o el codi portàtil. Els blocs múltiples van sense gravats. Els JSON anteriors conserven la base original en reimprimir. Per adoptar els nous relleus als taulers v13–v32, tria **Actualitza el relleu a la 0.36** i desa’n una còpia. Pot caldre reimprimir les peces afectades.

**Fons de contrast · 3MF** afegeix una làmina local darrere del codi (S1C o P1C). Amb primera capa i capes ordinàries de 0,20 mm es veu a la tercera capa. El taller tria el filament que destaca més entre els disponibles a la placa sense afegir canvis manuals al pla. La guia indica la capa i el filament. Si falta un segon color compatible o la placa requereix revisió, el gravat queda del color de la base. Hi pot haver purgues addicionals. Ajusta els gruixos al taller i al laminador i comprova’n la previsualització. L’STL manté el gravat monocrom.

## Escull l’escala

El taller s’obre a **Illa**. També pots explorar **Conca**, **Llac alpí** i **Terrasses**, obrir un JSON o prémer **Nou tauler**. Els taulers que crees o obres queden a **El meu tauler**. Desa’l abans de substituir-lo.

Acosta el punter a qualsevol dels quatre costats del tauler. El **+** mostra en gris la franja que afegiràs. El **−** ressalta en vermell les peces que retiraràs. Fes clic per aplicar el canvi. Amb el dit, toca primer una peça de la vora. A les cantonades podràs triar entre dos costats. Amb el teclat, obre **Mida, escala i capes → Amplia o retalla el tauler** i tria el signe del costat corresponent.

La franja nova continua el relleu de la vora amb variants pròpies. Si un riu sortia per aquella vora, es prolonga a la mateixa cota. Afegir una fila al nord i una columna a l’oest mou A1 a B2 i en conserva la geometria. **Canvia la mida** permet ajustar diverses files del sud i columnes de l’est alhora. El tauler visible admet de 4 a 24 peces per costat i fins a 240 en total.

Un riu, una carretera o un llac poden quedar tallats pel marc. **Desfés** recupera el pas anterior. Si tornes a ampliar pel costat retallat, reapareixen les peces que hi havia. El JSON conserva el paisatge exterior per fer-ho possible i requereix la beta 0.42 o posterior. L’STL i el 3MF només inclouen les peces visibles.

**Costat de la tessel·la** comença a 7 cm als exemples i als taulers nous. També pots triar 5 o 6 cm. Els taulers desats conserven la seva mida. L’escala es manté i augmenten el territori i el nombre de mostres per peça. La taula correspon a les peces de 7 cm.

| Escala | Per peça | Tauler de 8 × 8 | Representació |
| --- | --- | --- | --- |
| Local · 1:40.000 | 2,8 km | 22,4 × 22,4 km | Turons amplis, riberes obertes, cases amb teulada i capçades individuals |
| Regional · 1:200.000 | 14 km | 112 × 112 km | Carenes, valls fluvials, boscos en grups i pobles simplificats |
| Continental · 1:1.000.000 | 70 km | 560 × 560 km | Serralades ramificades, valls estretes, masses forestals i vies fines |

Prova de seleccionar C4 a l’illa i canvia l’escala sense moure la càmera. Observa com entra l’afluent, com canvia la vall i on es distingeixen les capçades. Es conserven les peces, els rius i les connexions que has dibuixat. Les formes interiors es tornen a generar. Si ja n’has imprès una part, mantén l’escala del tauler original per conservar l’encaix.

L’escala permet treballar les distàncies al mapa. Les alçades, les amplades de rius i carreteres i la mida dels edificis són convencions visuals per facilitar la lectura i la impressió. Per exemple, una via d’1,6 mm a escala regional representa un símbol. Mesura les distàncies entre pobles, evita deduir l’amplada real de la calçada. En obrir JSON antics de Costa, Riu i Alta muntanya es conserva l’editor de vèrtexs.

Per comparar les ribes, obre una **Illa** nova de 8 × 8 a escala **Local** i mira la confluència de C4 i el bosc al costat del pont de B4. A partir de la v10, el visor, l’STL i el 3MF afegeixen detall als marges de l’aigua. A escala local també es refinen les capçades i s’abaixa la vegetació a tocar de les vies. Si obres un JSON antic es conserva la malla de la seva versió.

## Detalls de l’entorn

Desplega **Mida, escala i capes → Detalls automàtics**. Als taulers nous, els torrents baixen fins a un curs existent i els ramals es connecten a les carreteres. A escala local també hi ha masies aïllades i senders de muntanya. Els detalls acaben dins de la peça i es poden desactivar per separat. Els projectes anteriors conserven el seu generador.

**Roques si sobren filaments** està desactivat d’entrada. Afegeix petits afloraments en terreny sec quan la peça encara té marge de colors. A l’illa regional de mostra amb quatre filaments, prova-ho a D2. La tria es desa al JSON i s’adapta a la capacitat de la impressora seleccionada en obrir-lo.

Les carreteres i els seus ponts comparteixen amplada als accessos. El traç fa 2,9 mm en local, 1,6 mm en regional i 0,9 mm en continental. En aquesta última escala el taller representa els pobles amb un nucli compacte i les ciutats amb diverses illes urbanes si hi ha prou espai.

### Túnels sota les muntanyes

La v25 arrodoneix les boques i reconstrueix la coberta amb les mateixes regles de prat, roca, neu i bosc que la resta del vessant. El 3MF conserva la superfície sobre el nucli que forma la volta.

A **Illa**, selecciona **E6** i gira el visor per veure la carretera que travessa la carena al costat del poble. Desactiva **Mida, escala i capes → Túnels sota les muntanyes** per comparar el túnel amb el desmunt. La rasant de la calçada es manté. A **F5** pots veure un túnel i un pont a la mateixa peça.

El taller busca prou profunditat i longitud per construir una volta amb dues boques dins de la mateixa peça. Si hi ha massa poc gruix o una interferència amb aigua, edificis o un pont, manté el desmunt. La forma i les dimensions són simbòliques. Abans d’imprimir revisa les boques i els suports al laminador.

Els taulers anteriors mantenen la geometria original en obrir-los. Per provar els túnels amb una còpia d’un tauler compatible, tria **Encaixos i inventari → Actualitza el relleu a la 0.36**.

## Converteix una regió

A **Edita el paisatge → Regió**, toca dues cantonades oposades al mapa o al visor. Prova **A1** i **D2** a l’illa, selecciona **Arxipèlag de 3 illes** i prem **Converteix**. També pots crear dues illes, una plana o una serralada. La selecció rectangular es desa amb el tauler i les peces es poden imprimir per separat.

La regió conserva el perfil del perímetre. Per als arxipèlags, planes i serralades, tria una zona sense rius traçats, carreteres ni nuclis. Els detalls locals automàtics de la selecció es retiren mentre estigui convertida. Per canviar el tipus o recuperar el terreny original, torna a l’eina i toca qualsevol peça de la regió. També pots prémer **Desfés**. Recupera el terreny abans de pintar-hi o traçar-hi una via o un curs.

### Cims i carenes obliqües

A la 0.32, els pics i les crestes modulars tenen espatlles asimètriques, colls i esperons que poden avançar en diagonal. Quan hi passa un riu o una carretera la carena es desplaça cap al vessant lliure. Es mantenen les cotes compartides, els codis de connexió i el relleu anterior en obrir un JSON antic.

En unir dos costats contigus, les vies de pas sense nucli i els rius senzills poden escurçar el revolt en diagonal. El tram de contacte segueix la direcció de la unió. Les cruïlles, els meandres explícits, els estanys i les desembocadures mantenen els seus traçats específics.

### Variants de costa

En un tauler modular nou, els passos de costa se situen al mig de les vores mixtes. Quan els passos són en costats contigus, la costa pot tallar la cantonada en diagonal. Les fletxes de **Forma de la peça** et permeten variar la punta o l’entrant sense canviar les vores. Amb la llavor 43 de l’exemple següent, segueix la costa des d’E21 fins a G23. Prova a intercanviar F22 amb F23 fent mitja volta.

**Peces impreses.** La lletra C identifica el pas centrat. Ajunta 2C amb 3C a la plana i 11C amb 12C a la muntanya. Els perfils antics 2 i 3 queden arran de la cantonada. Conserva el JSON original per reimprimir-los. En actualitzar una còpia del tauler a la 0.30, cal canviar les dues peces de cada unió que passa a dur C.

Selecciona una peça modular de mar arran de terra i canvia’n la variant a **Forma de la peça**. Segons l’espai disponible, hi apareixeran caps, puntes, istmes, illots o petits penya-segats. `coast.js` modifica l’interior i conserva el perfil compartit amb les veïnes.

Quan la costa travessa dos costats oposats, pots triar **Automàtica**, **Platja**, **Cala**, **Badia profunda** o **Costa irregular**. Les fletxes varien el contorn. La tria es desa al JSON i només s’aplica mentre el perfil sigui compatible. Les desembocadures i les regions dibuixades tenen prioritat.

En mode automàtic, dues o més peces compatibles seguides formen una platja contínua. Amb **Sorpresa**, 8 × 24, 7 cm, escala continental, llavor 43 i densitats normals, prova C14–E14. Canvia D14 a **Cala** i torna a **Automàtica** per refer la platja. Cadascuna de les tres peces es pot imprimir per separat i girar per encaixar en altres posicions compatibles.

### Desembocadures modulars

En una peça de desembocadura, obre **Forma de la peça**. Tria **Delta** per dividir el curs en tres braços o **Estuari** per eixamplar-lo. Les fletxes canvien les ribes, les clapes de vegetació i les llacunes. **Desembocadura** recupera el curs simple.

En mode modular, el baix curs i la peça de mar es modelen conjuntament quan el tram anterior és un riu o una confluència en una plana lliure, sense carreteres ni nuclis, amb pas obert al mar. Si no hi ha espai es conserva la forma compacta. El codi gravat porta una **D** per als tres braços o una **E** per a una llera ampla. Per exemple, **4↓D** encaixa amb **4↑D**. Les dues peces es poden imprimir i intercanviar per separat amb altres peces compatibles.

Amb **Sorpresa** i la configuració de la llavor 43 indicada a sota, compara els deltes G7–G6 i E19–E20 amb els estuaris B8–B9 i G15–H15. Tots quatre travessen la junta a 4,95 mm i baixen fins al mar a 4,4 mm. En actualitzar un tauler antic es mantenen els tipus de desembocadura que ja hi havia. Per reproduir la nova selecció automàtica, genera el tauler de nou.

### Xarxes automàtiques a Sorpresa

Amb **Peces modulars**, el generador reserva com a màxim un fiord i un congost si hi ha espai. Un fiord necessita mar obert i un massís a la costa. Un congost aprofita un tram continu de riu entre muntanyes. Sense xarxes encara pot aparèixer un fiord. Les regions es marquen amb un contorn clar a l’esquema i es poden desfer individualment des de **Regió → Recupera el terreny original**.

Amb la llavor **43**, **8 × 24**, **7 cm**, escala **Continental** i densitats normals, obre **Explora els accidents…** per veure el fiord C22–D24 i el congost G11–H13. Els passos de fiord amb dues ribes de terra a cotes desiguals afegeixen **F** al codi. Per exemple, 5F encaixa amb 6F. Els passos fluvials del congost duen **G**. Les composicions v35 i anteriors conserven les seves regions en obrir-les.

A **Nou tauler → Sorpresa** tria **8 × 24**, **7 cm**, escala **Continental** i llavor **43**. L’esquema marca l’aigua en blau, els nuclis en terracota i les vies en crema. Desactiva **Genera rius, afluents, poblacions i vies** per comparar el mateix terreny sense xarxes.

Ajusta **Rius**, **Afluents**, **Poblacions**, **Carreteres**, **Camins** i **Petits nuclis** per separat amb **Cap**, **Baixa**, **Normal** o **Alta**. L’esquema mostra la xarxa principal. Sense rius es desactiven els afluents. Canviar la hidrografia pot moure les poblacions i les carreteres per trobar terreny sec. Pots deixar poblacions sense carreteres i a l’inrevés. El JSON en conserva els ajustos.

Als taulers nous, obre **Detalls automàtics** per canviar els camins secundaris i els petits nuclis en qualsevol moment. Només s’afegeixen on hi ha prou espai dins la peça. Baixar la densitat de camins conserva les cases, i canviar els veïnats conserva els camins. A escala local també es regulen les masies aïllades.

Amb les quatre densitats normals, aquesta llavor dona quatre rius, tres afluents i dotze nuclis. Busca el pont i el túnel de F19. En altres taulers la xarxa depèn dels passos disponibles. Els rius poden sortir per una vora baixa i les poblacions poden quedar aïllades si no hi ha pas per terra. Les superfícies planes d’un curs baix poden compartir cota entre peces consecutives.

Els traçats es poden editar amb les mateixes eines que els manuals. En obrir un JSON es respecten les edicions, fins i tot si s’han esborrat totes les vies o conques. Redimensionar conserva les xarxes existents i deixa el terreny afegit per editar a mà.

## Connecta poblacions

Als taulers modulars nous, **Mida, escala i capes → Carreteres arran de costa** està activat per defecte. Si una carretera travessa diverses peces de plana amb mar al mateix costat, pot acostar-se a la riba sense tornar al centre a cada junta. Les entrades i sortides del conjunt es conserven. Per recuperar els passos centrats, desactiva l’opció. Els taulers desats amb versions anteriors conserven el traçat original.

Prova **Sorpresa** amb 8 × 24, llavor 43, escala regional, peces de 7 cm i densitats normals. Segueix la carretera de B14 fins al poble de B17. Si ja tens la impressió de la 0.49, pots conservar B14 i B17 i canviar B15 i B16 juntes. L’altra parella és D11 i D12. Gira les peces fins que coincideixin **4=←** i **4=→**. Una carretera centrada **4=** no encaixa amb un pas lateral.

Per fer un **pont marítim**, activa **Peces modulars** i **Ponts** en un tauler nou. Amb **Vies**, toca les dues ribes o arrossega en línia recta d’una a l’altra. Cal que hi hagi una sola peça de mar al mig. Les tres peces han d’estar lliures de rius i regions especials. Amb **Esborra trams** fes el mateix gest per retirar el pont sencer. Si desactives els ponts, el traçat queda desat i reapareix quan els tornes a activar.

La **P** identifica els accessos. Gira la peça i comprova les dues parelles a **Com funciona?**. Els pilars divideixen la llum en trams de fins a 12 mm amb un pas lliure d’uns 1,37 mm sobre el mar. Prova **Sorpresa** amb 8 × 24, llavor 43, escala regional, peces de 7 cm i densitats normals. A C13 es manté el pont. A B14 la carretera es corba sobre una franja de terra dins de la mateixa peça.

Amb una riba contínua a un costat i mar obert a l’altre, selecciona el pas per alternar entre **carretera costanera** i **pont**. Aquest canvi modifica també els encaixos de les dues peces d’accés. Per muntar aquesta variant de B14 calen els accessos corresponents de B13 i B15. La volta per A13, A14 i A15 continua disponible.

Amb camins de densitat normal o alta, els petits nuclis d’una mateixa peça poden comunicar-se directament per un camí interior. Busca A9 i B9 al mateix tauler. Aquests camins conserven les vores i eviten aigua, edificis i pendents abruptes.

Selecciona la peça de mar del pont. Si hi ha pas per terra, el mapa mostra la volta en taronja. **Desvia per terra** substitueix el pont i aprofita els trams existents. **Retira només el pont** conserva les carreteres de les ribes. En un retall cal tenir les dues ribes a la vista. Els ponts dibuixats a mà es conserven fins que els editis.

Amb **Detalls automàtics**, els ramals curts segueixen el pendent i busquen un indret sec i prou planer per a una masia o un veïnat. En regional i continental, cada volum representa un grup de cases. Les edificacions i els senders es poden amagar per separat. Els ramals no creuen les vores.

A **Illa**, compara el poble de F3, la ciutat de B6 i la metròpoli costanera de G4. Tria una peça de terra i selecciona **Poble**, **Ciutat**, **Metròpoli** o **Sense nucli**. El taller busca espai al voltant de la via, evita l’aigua i els desnivells forts i mostra quants edificis o agrupacions hi ha pogut encabir. Les fletxes de variant canvien la distribució.

En local s’hi distingeixen les teulades i els edificis alts del centre. En regional i continental, cada volum representa un conjunt de cases. Les masies amb carretera a la peça busquen un accés sec fins a la via. Els senders queden dins de la peça.

Prem **Vies** i arrossega per peces de terra o toca-les una a una. Toca de nou l’última peça per deixar el traçat i començar-ne un altre. Per crear una cruïlla fes coincidir dos traçats en una mateixa peça. Per retirar connexions, tria **Esborra trams** i ressegueix la via. Acaba amb **Fet**. Cada traç es pot desfer.

El mapa lateral dibuixa les connexions de forma esquemàtica. Els rius i les vies poden travessar en diagonal l’interior d’una peça entre costats consecutius. Es mantenen les connexions per costat. Al visor, la carretera s’adapta al terreny amb corbes i una rasant suau. Amb **Ponts** activat, la carretera passa per damunt del curs quan hi caben dos estreps secs i un tram lliure de fins a 12 mm. Als passos massa llargs, oblics o propers a la vora pot quedar un gual. L’aigua conserva el traçat i les cotes. Desactiva la casella per comparar-ho amb la xarxa de guals.

A l’**Illa** de 8 × 8, busca B4, F5 i D7. Selecciona la peça per consultar el pas lliure mínim sobre l’aigua. Prem **Previsualitza la peça** i gira-la fins a veure el pont de costat. Compara’l amb la vista del laminador abans d’imprimir. La llum que pot salvar la impressora sense suports depèn de la màquina, el filament i els ajustos.

La vista didàctica distingeix teulades de terracota i vies clares. Al 3MF tots dos elements comparteixen per defecte el filament de terra. Pots canviar-ho a **Assigna els filaments**.

## Primer repte

A **Illa**, identifica les quatre conques del tauler de 8 × 8. Busca els deltes a l’oest i al sud i els estuaris al nord i a l’est. Quina desembocadura té tres braços? Canvia-la per un estuari i compara el resultat. Pots separar les peces per inspeccionar les unions. Durant la sessió pots alternar els taulers sense perdre els canvis.

- **Llac alpí** i **Terrasses** permeten comparar un llac de set peces amb una successió de llacs a cotes diferents.
- **Conca** té 24 peces. Segueix el curs principal des de l’estany d’A1, per la cascada de B1, l’estany petit de B2 i l’embassament de C2. De quin altre estany ve l’afluent que hi arriba a C3? Com canvia l’amplada del riu fins a la desembocadura de F3?
- **Nou tauler** permet triar entre illa, península, continent, alta muntanya i sorpresa. Tria de 4 a 24 files i columnes de manera independent amb un màxim de 240 peces. La mateixa combinació de paisatge, mida i llavor reprodueix el punt de partida. Per canviar-los prem **Nou tauler**.

A **Illa**, **Conca** i els taulers aleatoris nous, prem **Pinzell**. Tria mar, plana, muntanya o alta muntanya i toca les peces al mapa o al visor. Acaba amb **Fet**. Per canviar la costa sota un riu o tancar l’accés d’una desembocadura al mar, retira primer el curs afectat. En un tauler de muntanya pots obrir una badia pintant el mar des de la vora cap a l’interior.

Als JSON antics de **Costa**, **Riu** i **Alta muntanya**, amb **Edita els vèrtexs**, tria una cota i aplica-la als punts del mapa. **Perfils dels costats** canvia el relleu entre els dos extrems d’una vora i actualitza la peça adjacent. Si canvies un vèrtex, els perfils que deixen de ser compatibles tornen a la forma natural. Consulta la [llista de cotes i connexions](ROADMAP.md).

## Dibuixa una conca

1. A **Conca**, prem **Nou riu**. Toca una peça de terra al visor o al mapa lateral. Segueix els punts taronges per costats consecutius. Acaba sobre una peça d’aigua connectada al mar exterior o, després de recórrer almenys dues peces de terra, arriba a la vora i prem **Acaba fora del mapa**. Pots afegir nous rius amb desembocadures independents a qualsevol banda del tauler. Si t’encalles, fes servir **Torna un pas**. **Cancel·la** o Esc conserva el tauler anterior.
2. Amb **Afluent**, comença en una peça lliure i acaba sobre un curs existent. Pots fer afluents d’afluents. A la confluència, observa l’amplada del riu i compara les cotes d’entrada i de sortida.
3. Selecciona una peça i tria **Formes que hi encaixen**. Pots començar amb una font o un estany, afegir una cascada en un tram intermedi o provar un embassament a la confluència. Entre costats oposats també pots fer un meandre en llaç com el de Flix.
4. Tria la peça de desembocadura i canvia entre **Desembocadura**, **Delta** i **Estuari**. A cada conca el motor calcula el descens i l’amplada dels cursos per separat.
5. Prem **Retira aquesta conca** o **Retira aquest afluent** per eliminar el traçat seleccionat i els afluents que en depenen. **Desfés** recupera fins a 20 canvis per tauler durant la sessió.

**Rius sense mar.** A **Nou tauler**, crea una zona d’alta muntanya i pinta una franja de plana que arribi al límit. Dibuixa-hi un riu i tria **Cota de la vall** per continuar el curs fora del tauler. A les cantonades pots escollir per quin dels dos costats surt. **Curs baix** situa la sortida a 4,6 mm, just per sobre del mar, amb un descens suau de 0,08 mm per peça en trams ordinaris. Les cascades conserven el salt.

Els nous cursos comencen en una **Font**. A la primera peça també pots escollir **Estany de capçalera** o **Estany petit**. Segueix el curs i comprova com augmenta l’amplada de sortida segons la longitud recorreguda, el descens i els afluents. A l’illa, compara la surgència de D4 amb l’estany d’E4. El gruix imprès pot variar segons el pas de la malla i el broquet.

El tauler adapta les cotes de tota la xarxa. Si ja n’has imprès alguna peça, comprova les unions abans de combinar-la amb una altra versió. **Desa tauler** conserva el traçat i les variants per reimprimir-los.

## Recuperar una composició

**Desa tauler** baixa un JSON amb la versió del generador, les mides, els vèrtexs i la forma i variant de cada peça. **Obre tauler** permet recuperar-lo en un altre dispositiu. També accepta el fitxer `composicio.json` extret del ZIP del pilot. Guarda el JSON abans de tancar el navegador. Els taulers v5 i v6 s’obren amb el generador original. Si els tries una escala passen a v13 i pots afegir-hi vies i poblacions. Els taulers v7, v8, v9, v10, v11 i v12 conserven la geometria anterior de relleu i vegetació. Els JSON v7 recuperen els guals originals fins que activis **Ponts sobre els rius**. Desa la nova composició amb un altre nom si vols reimprimir també les peces antigues.

## Colors i materials

Els taulers nous utilitzen la [carta de Bambu Studio](https://github.com/bambulab/BambuStudio/blob/master/resources/profiles/BBL/filament/filaments_color_codes.json) per a **Bambu PLA Matte**. A **Detalls dels filaments** hi ha els noms i les referències. En obrir un JSON anterior pots aplicar la paleta sense alterar les assignacions ni el nombre de filaments.

| Ús | Bobina PLA Matte | Color |
|---|---|---|
| Terra, sorra i conreus | Desert Tan 11401 | `#E8DBB7` |
| Aigua | Sky Blue 11603 | `#56B7E6` |
| Prats | Grass Green 11500 | `#61C680` |
| Roca | Ash Gray 11102 | `#9B9EA0` |
| Bosc | Dark Green 11501 | `#68724D` |
| Vies i ponts | Bone White 11103 | `#CBC6B8` |
| Edificis | Terracotta 11203 | `#B15533` |
| Neu | Ivory White 11100 | `#FFFFFF` |

El 3MF indica el color i la família GFA01 per als tons de la taula. Els lots automàtics consecutius que caben sense pauses conserven les posicions F comunes que hi caben. Comprova la correspondència amb les ranures reals de l’AMS a Bambu Studio abans d’imprimir. El taller no consulta les bobines carregades ni fixa cap model d’impressora.

**Capacitat de la impressora.** Al panell d’impressió o al visor compacte, indica quants colors pot utilitzar la màquina sense canviar bobines a mà. Pots triar d’1 a 16, amb 4 per defecte. Si cal mostrar avisos i encara no has triat la capacitat, el visor t’ho demana. El navegador recorda la resposta i si has triat **Amaga avisos**. En obrir el mateix JSON en un altre ordinador es fan servir les preferències d’aquell navegador. El nombre de colors del tauler continua limitat a vuit.

**Conserva els colors** és l’opció inicial dels taulers nous. A **Colors i materials → Canvis entre capes** pots ajustar el gruix de la primera capa i de les següents (0,20 mm inicialment). Per a les peces soltes, el taller calcula a quines capes apareix cada filament i combina les peces de cada placa. Intenta omplir les plaques aprofitant canvis manuals entre capes i manté separades les peces amb conflictes de la resta. Desmarca **Agrupa peces amb pauses manuals** si prefereixes els lots per nombre total de colors. Els blocs agrupats del tauler i la paleta manual del tauler complet mantenen el recompte per colors totals.

Amb l’agrupació per capes, **5/4** indica que cinc filaments podrien coincidir en una capa quan hi ha quatre ranures. Un **!** indica que cap assignació fixa a les ranures permet fer tots els canvis entre capes. Si la peça només necessita pauses entre capes, la guia ho indica sense marcar-la com a conflicte. La base massissa pot aprofitar qualsevol filament que ja s’utilitzi a la placa per escurçar la durada d’un filament, sense alterar-ne la superfície. **Redueix a N** manté el límit de colors totals, amb possibles diferències a les juntes. Pots protegir fins a quatre categories, sense superar la capacitat de la màquina.

**Guia de capes** identifica els filaments del projecte (F) i proposa ranures (R) i pauses. Per exemple, si el blau deixa de ser necessari a la capa 22 i el bosc comença a la 27, es pot proposar la mateixa ranura per als dos. El taller deixa marge per al canvi quan pot. Comprova que el laminador i la impressora permetin l’assignació, verifica les capes i que la bobina es pugui retirar en aquell moment, i programa les pauses manualment. El 3MF conserva els filaments separats.

El càlcul talla els volums al centre de cada capa i inclou el nucli, les cobertes i els ponts. És una estimació per a capes fixes i impressió per capes. La mida del broquet, els detalls petits, el farciment, els suports, les purgues o l’alçada adaptativa poden alterar el resultat. Revisa sempre el laminat definitiu.

**Prioritza la sorra a la costa.** Amb **Redueix a N → Colors protegits**, els taulers nous reserven el color de la terra a les peces on toca el mar, després de les categories que has protegit. Així una platja que travessa diverses peces manté el color. Si falten bobines, el prat i el bosc poden compartir verd per conservar la roca. Pots activar aquesta opció en un JSON antic sense canviar-ne el relleu. El visor i el 3MF fan servir la mateixa tria.

Si vols mantenir sempre les mateixes bobines, tria manualment d’un a vuit filaments. A **Assigna els filaments** pots combinar les categories. Els colors i les assignacions es desen al JSON. Els projectes antics conserven la configuració anterior fins que la canviïs.

**Impressió 3MF** és la vista inicial. Mostra els filaments assignats amb colors sòlids i ombres. **Paisatge** recupera els degradats del relleu. En els taulers nous, les dues vistes i el 3MF multicolor comparteixen els contorns de cada capa. L’exportació tanca els volums per tipus, fins i tot si comparteixen filament, amb un recobriment de 0,56 mm en vertical. Amb un sol filament s’exporta el bloc sencer sense divisions internes. Les opcions de color no afecten els STL. Revisa al laminador si la impressora pot gestionar tots els filaments seleccionats.

**Vegetació en relleu** afegeix grups de capçades a la geometria del visor, els STL i el 3MF. Si la desactives, el verd es manté i desapareixen les capçades. S’activa d’entrada a Illa, Conca i els nous taulers aleatoris. Els JSON anteriors conserven el relleu original. El JSON nou desa la vegetació i els colors.

## Peces

Les peces fan 50, 60 o 70 mm de costat. Per intercanviar-les cal que coincideixin les mides. **STL** ensenya la mateixa geometria que s’exporta, en monocrom i amb les cares dels triangles visibles. La vista en color és orientativa.

Tria una peça i la mida del bloc. S’estén cap a la dreta i avall i es desplaça cap endins si arriba al límit del tauler. El mapa ressalta la selecció. Pots imprimir una fila o columna de fins a quatre peces o un quadrat de 2 × 2 com a sòlid únic. La previsualització permet girar el bloc per sota. El solc opcional de 0,3 mm marca les divisions a la cara superior, també a l’aigua. Deixa’l desactivat per conservar l’estany completament pla.

**Descarrega** exporta la selecció. A **Tot el tauler**, tria l’amplada i la fondària màximes de cada bloc. Amb 1 × 1 rebràs cada peça per separat. Amb peces de 5 cm i blocs de 4 × 4, l’illa de 40 × 40 cm s’exporta en quatre blocs de 200 × 200 mm. Deixa prou marge a la placa de la impressora. Si la divisió no és exacta, l’última fila i l’última columna seran més petites. El mapa lateral marca els talls amb línies discontínues.

**Descarrega → Lot a mida · 3MF** obre el mapa de selecció. Toca les peces que vulguis, encara que estiguin separades. Per treure’n una, toca-la al mapa o a la placa. Pots filtrar per contingut sense perdre la tria. Amb paleta automàtica, **Sense colors nous** ressalta les peces que només necessiten colors presents al lot. **Buida el lot** permet preparar una altra tirada. El taller recorda la selecció mentre treballes al mateix tauler. Obrir un altre tauler o canviar el nombre de files o columnes buida la selecció.

La placa de 256 × 256 mm admet fins a nou peces de 7 cm o setze de 5 o 6 cm, amb 4 mm de separació. S’ordenen per files del tauler i cada peça és un objecte independent. Revisa el marge disponible per a la torre de purga i les vores d’adhesió al laminador, sobretot quan omplis la placa. El 3MF inclou la composició completa a `Metadata/composicio.json` i les peces, posicions i assignacions del lot a `Metadata/lot.json`.

El mapa mostra els colors d’origen i la placa previsualitza la paleta comuna del lot. Amb **Compatibles per capa** es comprova el conjunt que resultaria d’afegir cada candidata. El filtre conserva els colors i permet pauses entre capes. A **Canvis de bobina i capes** pots veure el gràfic, consultar les ranures i descarregar la guia en TXT. També queda a `Metadata/capes.txt` del 3MF. Activa **Limita a…** per reduir els colors totals. En mode manual es respecten les assignacions i l’ordre de les bobines.

**Descarrega → Tot el tauler → Prepara les plaques · 3MF** obre el repartiment proposat de peces individuals. Es proven diversos ordres, moviments i intercanvis per reduir les tirades, els canvis manuals i les transicions entre filaments. És una aproximació. El laminador determina les purgues i els canvis reals. Pots baixar una placa, totes o la guia de capes. Les pauses s’han de programar al laminador.

Les peces que ja tenen problemes soles queden en plaques per revisar. Pots acceptar una reducció de colors només per a aquestes peces i veure el repartiment recalculat abans de descarregar-lo. La reducció és opcional i pot canviar els colors de les vores. **Lot a mida** manté la selecció manual.

L’exportació per a Bambu Studio agrupa les peces compatibles en plaques de 256 × 256 mm. Si calen diverses combinacions de bobines rebràs un ZIP amb un projecte 3MF per lot i un fitxer `filaments.csv` que indica els colors en ordre i les peces de cada lot. Si només cal una combinació rebràs directament el 3MF. Caben fins a 16 peces soltes de 5 o 6 cm, o 9 de 7 cm, amb 4 mm de separació. Abans d’imprimir comprova al laminador els perfils, l’espai de purga i el marge de la teva impressora. Cada projecte inclou `Metadata/composicio.json` per recuperar el tauler.

El ZIP d’STL conté un STL per bloc, la composició en JSON i, quan agrupes peces, un fitxer `blocs.json` amb la distribució. La composició recupera el paisatge. La mida d’exportació, el solc i la càmera són opcions temporals. Importa cada STL com a objecte independent al 100 % i distribueix els objectes a la placa. Tots comparteixen l’origen local.

La compatibilitat de les vores i el tancament de les malles tenen proves digitals. L’encaix físic, els jocs i la resistència encara s’han de validar. [Properes línies de treball](ROADMAP.md).

## Safates modulars · Prototip S1

### Una peça per a quatre cel·les

A **Descarrega → Peça o bloc**, tria **2 × 2 · Amb ranures per a safata**. Toca una tessel·la del tauler per moure el quadrat ressaltat. La peça triada marca la cantonada superior esquerra sempre que hi hagi espai. **Veure la base** mostra les dues ranures creuades. **Torna al tauler** permet triar una altra regió.

El bloc pren la mida de les tessel·les del tauler. Els selectors de separador i joc estan sincronitzats amb **Safates modulars** durant la sessió. Si ja tens la safata impresa, comprova tots dos valors. Per a peces de 70 mm, separador d’1 mm i joc de 0,1 mm per banda, el bloc fa 141,2 × 141,2 mm i les ranures fan 1,2 mm d’ample i 3,5 mm de fondària. Pots imprimir el **Marc de prova** per comprovar l’encaix abans de gastar filament en el relleu.

**Descarrega el bloc · 3MF** crea una sola peça en una placa, amb els filaments assignats als volums corresponents. En mode automàtic, el taller calcula una paleta comuna per a les quatre tessel·les i la limita a la capacitat de la impressora (quatre filaments inicialment). Pots desmarcar aquest límit per estimar les capes sobre la geometria del bloc amb ranures. En mode manual es respecten les assignacions. El taller et demana confirmació si estima que hi haurà canvis manuals o conflictes. El fitxer conserva el tauler a `Metadata/composicio.json` i les dimensions, la selecció i la paleta a `Metadata/bloc.json`.

A Bambu Studio, obre el 3MF com a projecte, selecciona el perfil de la teva impressora i revisa els filaments i les purgues. La placa de referència és de 256 × 256 mm, amb PLA d’1,75 mm, broquet de 0,4 mm i una purga inicial de 280 mm³ entre colors. Recalcula-la per a les bobines que faràs servir.

També pots descarregar l’STL monocrom. Les ranures inferiors són independents del solc superior opcional. L’opció 2 × 2 ordinària i els altres blocs ordinaris conserven la base amb encaixos de papallona.

### Preparar la safata

A **Impressió → Safates modulars**, tria entre 1 i 4 columnes i files per a tessel·les individuals de **5, 6 o 7 cm**. El selector pren la mida del tauler en obrir-se i pots canviar-la sense modificar les peces. Pots girar i ampliar la vista de la safata, veure’n la base i examinar com queden dues safates unides per sota. Les malles de la vista i dels STL són les mateixes. La safata es descarrega a part i no modifica el tauler desat.

Si la mida coincideix amb la del tauler, activa **Mostra les peces del tauler** per veure el sector de la peça seleccionada dins de la safata. Les tessel·les es descarreguen per separat. A **Prova** pots veure i baixar només l’STL de calibratge de la papallona triada.

El joc inicial és de 0,1 mm per banda. Cada buit fa 50,2, 60,2 o 70,2 mm. Tria el **Gruix del separador** a part del joc. Dues vores exteriors juntes sumen el gruix triat. La base fa 3,8 mm i les parets sobresurten 3,2 mm. Un forat de 34, 44 o 54 mm permet empènyer la peça des de sota. **Combina safates amb la mateixa mida de peça, separador i joc** perquè coincideixin els centres de les ranures. Amb vores de 0,5 mm comprova al laminador que la paret quedi contínua.

| Separador | Vora exterior | Entre peces centrades amb joc de 0,1 mm | Safata 2 × 2 per a peces de 5 / 6 / 7 cm |
| --- | --- | --- | --- |
| 1 mm (inicial) | 0,5 mm | 1,2 mm | 102,4 / 122,4 / 142,4 mm de costat |
| 1,5 mm | 0,75 mm | 1,7 mm | 103,4 / 123,4 / 143,4 mm de costat |
| 2 mm | 1 mm | 2,2 mm | 104,4 / 124,4 / 144,4 mm de costat |

Amb tessel·les de 7 cm, separador d’1 mm i joc de 0,1 mm per banda, una safata de 3 × 3 ocupa 213,6 × 213,6 mm. Per a plaques de 200 × 200 mm imprimeix mòduls de 2 × 2 o més petits. Les papallones mantenen les dimensions originals.

### Papallona flexible F1 · Prova inicial

La ranura S1 es manté. Si ja tens safates, imprimeix només **prova-flex-A-B.stl** al 100 % sense girar ni redistribuir. Si et falten safates, imprimeix dues còpies de l’STL d’1 × 1 del ZIP. Les dues A de l’esquerra tenen ressalts de 0,06 mm i les dues B de la dreta, de 0,12 mm. Els colors del visor només serveixen per distingir-les.

1. Revisa al laminador que els quatre braços de 0,92 mm quedin continus i les escletxes de 0,94 mm, obertes. Separa A i B en retirar-les.
2. Amb les safates cap per avall, introdueix primer la cara de la clau que tocava la placa. Prem el centre sense forçar. Prova A i passa a B només si A balla o cau.
3. Extreu la clau pel forat central amb pinces de punta roma, sense fer palanca sobre les aletes. Repeteix cinc vegades. Descarta qualsevol clau deformada, esquerdada o amb zones blanques.

La unió vertical depèn de la fricció. Evita aixecar les safates carregades. Les claus són petites i les ha de manipular un adult. La vista d’unió mostra la posició de muntatge amb A sense simular la flexió.

### Papallona rígida S1 · Alternativa

1. Obre **prova-encaix.stl** del ZIP al 100 %. Són cinc cossos separats. Conserva la disposició i comprova els ponts sobre les ranures al laminador. Amb les dues safates d’1 × 1 al darrere, les papallones tenen 0,05, 0,15 i 0,25 mm de joc d’esquerra a dreta.
2. Ajunta les safates cap per avall i prova la papallona central. Si balla, prova l’esquerra. Si costa d’entrar, prova la dreta. Treu-la abans de separar les safates. Les papallones són petites i cal supervisió adulta.
3. Gira el conjunt sobre la taula. Comprova que queda pla i que les tessel·les es poden posar i treure. Si cal, modifica el joc lateral de la tessel·la a 0,2 o 0,3 mm i repeteix la prova.
4. Imprimeix la safata final i una papallona per cada parella de ranures en contacte. Revisa la mida útil de la placa. Una safata de 4 × 4 supera els 200 mm.

La prova digital comprova el tancament, el volum, les dimensions i les ranures de cada costat. Encara cal comprovar físicament l’ajust i el desgast. Per ocupar quatre cel·les amb una sola peça, selecciona el bloc B1 amb ranures i el mateix joc i separador que a la safata.

## Desenvolupament

Amb Node 24 i pnpm 11, executa `pnpm install --frozen-lockfile`, `pnpm test` i `pnpm build`. Obre `docs/index.html` en un navegador amb WebGL 2. El document és autònom i també funciona fora de línia. GitHub Pages publica la carpeta `docs` de `main`.

- `land.js` conserva la geometria original v1. `terrain.js` defineix els altres taulers i els perfils compartits. `hydrology.js` valida els traçats i calcula les conques v4 a v36. `landscape.js` genera els paisatges editables i recupera les composicions v5 a v36. `water.js` genera els cursos i les làmines d’aigua. `glacial.js` defineix el relleu glacial i les ribes dels estanys. `lake.js` resol els llacs modulars i els seus codis de connexió. `terraces.js` agrupa les peces i segueix el desguàs entre llacs.
- `scales.js` i `biomes.js` defineixen els perfils de paisatge i la vegetació. `sizes.js` i `resize.js` gestionen el format i el canvi de dimensions. `filaments.js` i `ams.js` comparteixen les assignacions entre el visor i el 3MF.
- `tunnels.js` identifica els desmunts profunds i connecta la volta amb els marges de la calçada.
- `refine.js` subdivideix els marges de les vies, les ribes i les cobertes. `layers.js` comparteix el retall per capes entre visor i 3MF. `mesh.js` construeix els sòlids i escriu STL binari.
- `bridges.js` calcula els passos sobre els cursos d’aigua i uneix els taulers als estreps.
- `places.js` defineix les escales de treball i calcula les connexions, les rasants i els nuclis urbans.
- `cover.js` genera els boscos i els materials. `print-parts.js` separa la base i els colors. `bambu.js` adapta l’exportador de Relleu Obert i empaqueta les plaques.
- `composition.js` gestiona el format de recuperació.
- `tray.js` genera safates, papallones i paquets de prova. `tray-ui.js` en mostra la vista interactiva i `validate-tray.js` comprova els STL.
- `template.html` i `app.js` contenen la interfície i el visor.
- `validate.js` comprova compatibilitat, orientació, volum, mida i recuperació.

Projecte d’[ortogra.fi](https://ortogra.fi/) amb llicència MIT. El document generat inclou els avisos de Three.js, Earcut i fflate.
