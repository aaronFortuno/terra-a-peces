# Terra a peces · Beta 0.6

[Taller de geografia](https://terra.ortogra.fi/) per inventar paisatges a l’aula. Les formes del relleu es generen al navegador. No cal cap compte ni es consulta cartografia real.

## Primer repte

Obre **Costa** i selecciona B1. Canvia la badia amb les fletxes. Quina variant triaries per protegir un port del vent de mar? Gira el tauler i explica en què t’has fixat. Després prova de canviar un vèrtex i observa quines peces es modifiquen alhora.

A **Illa**, identifica les quatre conques del tauler de 8 × 8. Busca els deltes a l’oest i al sud i els estuaris al nord i a l’est. Quina desembocadura té tres braços? Canvia-la per un estuari i compara el resultat. Pots separar les peces per inspeccionar les unions. Durant la sessió pots alternar els taulers sense perdre els canvis.

- **Alta muntanya** té un estany entre A1, B1, A2 i B2. El fons de la vall glacial continua de C1 a C2. Compara el perfil en U amb el d’un coll canviant el costat sud de C1.
- **Riu** travessa quatre peces de plana. Prova el meandre en llaç de C1 i compara’l amb un revolt més obert.
- **Conca** té 24 peces. Segueix el curs principal des de l’estany d’A1, per la cascada de B1, l’estany petit de B2 i l’embassament de C2. De quin altre estany ve l’afluent que hi arriba a C3? Com canvia l’amplada del riu fins a la desembocadura de F3?
- **Aleatori** permet triar entre illa, península, continent, alta muntanya i sorpresa. Tria de 4 a 12 files i columnes de manera independent. La mateixa combinació de paisatge, mida i llavor reprodueix el punt de partida. Per canviar-los prem **Nou tauler**.

A **Illa**, **Conca** i els taulers aleatoris nous, prem **Edita la costa i el relleu**. Tria mar, plana, muntanya o alta muntanya i toca les peces al mapa o al visor. Acaba amb **Fet**. Per canviar la costa sota un riu o tancar l’accés d’una desembocadura al mar, retira primer el curs afectat. En un tauler de muntanya pots obrir una badia pintant el mar des de la vora cap a l’interior.

A **Costa**, **Riu** i **Alta muntanya**, amb **Edita els vèrtexs**, tria una cota i aplica-la als punts del mapa. **Perfils dels costats** canvia el relleu entre els dos extrems d’una vora i actualitza la peça adjacent. Si canvies un vèrtex, els perfils que deixen de ser compatibles tornen a la forma natural. Consulta la [llista de cotes i connexions](ROADMAP.md).

## Dibuixa una conca

1. A **Conca**, prem **Nou riu**. Toca una peça de terra al visor o al mapa lateral. Segueix els punts taronges per costats consecutius. Acaba sobre una peça d’aigua connectada al mar exterior o, després de recórrer almenys dues peces de terra, arriba a la vora i prem **Acaba fora del mapa**. Pots afegir nous rius amb desembocadures independents a qualsevol banda del tauler. Si t’encalles, fes servir **Torna un pas**. **Cancel·la** o Esc conserva el tauler anterior.
2. Amb **Afegeix afluent**, comença en una peça lliure i acaba sobre un curs existent. Pots fer afluents d’afluents. A la confluència, observa l’amplada del riu i compara les cotes d’entrada i de sortida.
3. Selecciona una peça i tria **Formes que hi encaixen**. Pots començar amb una font o un estany, afegir una cascada en un tram intermedi o provar un embassament a la confluència. Entre costats oposats també pots fer un meandre en llaç com el de Flix.
4. Tria la peça de desembocadura i canvia entre **Desembocadura**, **Delta** i **Estuari**. A cada conca el motor calcula el descens i l’amplada dels cursos per separat.
5. Prem **Retira aquesta conca** o **Retira aquest afluent** per eliminar el traçat seleccionat i els afluents que en depenen. **Desfés** recupera fins a 20 canvis per tauler durant la sessió.

**Rius sense mar.** A **Aleatori**, crea una zona d’alta muntanya i pinta una franja de plana que arribi al límit. Dibuixa-hi un riu i tria **Cota de la vall** per continuar el curs fora del tauler. A les cantonades pots escollir per quin dels dos costats surt. **Curs baix** situa la sortida a 4,6 mm, just per sobre del mar, amb un descens suau de 0,08 mm per peça en trams ordinaris. Les cascades conserven el salt.

El tauler adapta les cotes de tota la xarxa. Si ja n’has imprès alguna peça, comprova les unions abans de combinar-la amb una altra versió. **Desa tauler** conserva el traçat i les variants per reimprimir-los.

## Recuperar una composició

**Desa tauler** baixa un JSON amb la versió del generador, les mides, els vèrtexs i la forma i variant de cada peça. **Obre tauler** permet recuperar-lo en un altre dispositiu. També accepta el fitxer `composicio.json` extret del ZIP del pilot. Guarda el JSON abans de tancar el navegador.

## Materials i vegetació

**Vista 3MF** mostra la distribució aproximada dels quatre filaments. Canvia els colors a **Materials i vegetació**. Terra i base comparteixen filament. L’aigua, el verd i la roca tenen una capa superficial de 0,56 mm en vertical. Les vores de color al visor s’interpolen entre mostres. El 3MF separa els materials en volums tancats.

**Vegetació en relleu** afegeix grups de capçades a la geometria del visor, els STL i el 3MF. Si la desactives, el verd es manté i desapareixen les capçades. S’activa d’entrada a Illa, Conca i els nous taulers aleatoris. Els JSON anteriors conserven el relleu original. El JSON nou desa la vegetació i els colors.

## Peces

La beta genera peces de 50 × 50 mm. **Vista STL** ensenya la mateixa geometria que s’exporta, en monocrom i amb les cares dels triangles visibles. La vista en color és orientativa.

Tria una peça i la mida del bloc. S’estén cap a la dreta i avall i es desplaça cap endins si arriba al límit del tauler. El mapa ressalta la selecció. Pots imprimir una fila o columna de fins a quatre peces o un quadrat de 2 × 2 com a sòlid únic. La previsualització permet girar el bloc per sota. El solc opcional de 0,3 mm marca les divisions a la cara superior, també a l’aigua. Deixa’l desactivat per conservar l’estany completament pla.

**Descarrega** exporta la selecció. A **Imprimeix tot el tauler**, tria l’amplada i la fondària màximes de cada bloc. Amb 1 × 1 rebràs cada peça per separat. Amb 4 × 4, l’illa de 40 × 40 cm s’exporta en quatre blocs de 200 × 200 mm. Deixa prou marge a la placa de la impressora. Si la divisió no és exacta, l’última fila i l’última columna seran més petites. El mapa lateral marca els talls amb línies discontínues.

**3MF Bambu Studio** crea un projecte amb totes les plaques. Per provar-ho, obre **Illa**. Amb blocs de 4 × 4 tindràs quatre plaques amb un bloc a cadascuna. Amb 1 × 1 tindràs les mateixes quatre plaques amb 16 peces soltes a cadascuna. Les peces soltes tenen 4 mm de separació. Obre el fitxer com a projecte i comprova la impressora, els perfils de filament, l’espai de la torre de purga i el laminat. La distribució pressuposa una placa de 256 × 256 mm. El projecte inclou `Metadata/composicio.json` per recuperar el tauler.

El ZIP conté un STL per bloc, la composició en JSON i, quan agrupes peces, un fitxer `blocs.json` amb la distribució. La composició recupera el paisatge. La mida d’exportació, el solc i la càmera són opcions temporals. Importa cada STL com a objecte independent al 100 % i distribueix els objectes a la placa. Tots comparteixen l’origen local.

La compatibilitat de les vores i el tancament de les malles tenen proves digitals. L’encaix físic, els jocs i la resistència encara s’han de validar. [Properes línies de treball](ROADMAP.md).

## Desenvolupament

Amb Node 24 i pnpm 11, executa `pnpm install --frozen-lockfile`, `pnpm test` i `pnpm build`. Obre `docs/index.html` en un navegador amb WebGL 2. El document és autònom i també funciona fora de línia. GitHub Pages publica la carpeta `docs` de `main`.

- `land.js` conserva la geometria original v1. `terrain.js` defineix els altres taulers i els perfils compartits. `hydrology.js` valida els traçats i calcula les conques v4 a v6. `landscape.js` genera els paisatges editables i recupera les composicions v5 i v6. `water.js` genera els cursos, les làmines d’aigua i el terreny.
- `mesh.js` construeix els sòlids i escriu STL binari.
- `cover.js` genera els boscos i els materials. `print-parts.js` separa la base i els colors. `bambu.js` adapta l’exportador de Relleu Obert i empaqueta les plaques.
- `composition.js` gestiona el format de recuperació.
- `template.html` i `app.js` contenen la interfície i el visor.
- `validate.js` comprova compatibilitat, orientació, volum, mida i recuperació.

Projecte d’[ortogra.fi](https://ortogra.fi/) amb llicència MIT. El document generat inclou els avisos de Three.js, Earcut i fflate.
