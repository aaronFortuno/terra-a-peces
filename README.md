# Terra a peces · Beta 0.3

[Taller de geografia](https://terra.ortogra.fi/) per inventar paisatges a l’aula. Les formes del relleu es generen al navegador. No cal cap compte ni es consulta cartografia real.

## Primer repte

Obre **Costa** i selecciona B1. Canvia la badia amb les fletxes. Quina variant triaries per protegir un port del vent de mar? Gira el tauler i explica en què t’has fixat. Després prova de canviar un vèrtex i observa quines peces es modifiquen alhora.

A **Illa**, construeix una serralada, tres badies i un arxipèlag al nord-est. Pots separar les peces per inspeccionar les unions. Durant la sessió pots alternar els taulers sense perdre els canvis.

- **Alta muntanya** té un estany entre A1, B1, A2 i B2. El fons de la vall glacial continua de C1 a C2. Compara el perfil en U amb el d’un coll canviant el costat sud de C1.
- **Riu** travessa quatre peces de plana. Prova el meandre en llaç de C1 i compara’l amb un revolt més obert.
- **Conca** té 24 peces. Segueix el curs principal des de l’estany d’A1, per la cascada de B1, l’estany petit de B2 i l’embassament de C2. De quin altre estany ve l’afluent que hi arriba a C3? Com canvia l’amplada del riu fins a la desembocadura de F3?
- **Aleatori** crea una illa de 8 × 8 a partir d’una llavor numèrica. Torna a prémer el botó dins del tauler aleatori per proposar una llavor nova o repetir-ne una. La llavor reprodueix el punt de partida.

Amb **Edita els vèrtexs**, tria una cota i aplica-la als punts del mapa. **Perfils dels costats** canvia el relleu entre els dos extrems d’una vora i actualitza la peça adjacent. Si canvies un vèrtex, els perfils que deixen de ser compatibles tornen a la forma natural. Consulta la [llista de cotes i connexions](ROADMAP.md).

A **Conca** els passos entre peces són fixos per mantenir el descens. Tria una peça per consultar les cotes en mil·límetres des de la base. Pots canviar les variants, substituir l’estany de B2 o l’embassament de C2 per un tram de riu i comparar les tres formes del curs a D3 i E3. El meandre en llaç s’inspira en revolts com el de Flix. El paisatge és inventat.

## Recuperar una composició

**Desa tauler** baixa un JSON amb la versió del generador, les mides, els vèrtexs i la forma i variant de cada peça. **Obre tauler** permet recuperar-lo en un altre dispositiu. També accepta el fitxer `composicio.json` extret del ZIP del pilot. Guarda el JSON abans de tancar el navegador.

## Peces

La beta genera peces de 50 × 50 mm. **Vista STL** ensenya la mateixa geometria que s’exporta, en monocrom i amb les cares dels triangles visibles. La vista en color és orientativa.

Tria una peça i la mida del bloc. S’estén cap a la dreta i avall i es desplaça cap endins si arriba al límit del tauler. El mapa ressalta la selecció. Pots imprimir una fila o columna de fins a quatre peces o un quadrat de 2 × 2 com a sòlid únic. La previsualització permet girar el bloc per sota. El solc opcional de 0,3 mm marca les divisions a la cara superior, també a l’aigua. Deixa’l desactivat per conservar l’estany completament pla.

**Descarrega** exporta la selecció. **Tauler per peces** sempre genera un ZIP amb un STL per tessel·la i el JSON. El bloc, el solc i la càmera són opcions temporals. Importa cada STL com a objecte independent al 100 % i distribueix els objectes a la placa. Tots comparteixen l’origen local.

La compatibilitat de les vores i el tancament de les malles tenen proves digitals. L’encaix físic, els jocs i la resistència encara s’han de validar. [Properes línies de treball](ROADMAP.md).

## Desenvolupament

Amb Node 24 i pnpm 11, executa `pnpm install --frozen-lockfile`, `pnpm test` i `pnpm build`. Obre `docs/index.html` en un navegador amb WebGL 2. El document és autònom i també funciona fora de línia. GitHub Pages publica la carpeta `docs` de `main`.

- `land.js` conserva la geometria original v1. `terrain.js` defineix els taulers v2 i v3 i els perfils compartits. `water.js` genera els cursos, les làmines d’aigua i la superfície contínua de la conca.
- `mesh.js` construeix els sòlids i escriu STL binari.
- `composition.js` gestiona el format de recuperació.
- `template.html` i `app.js` contenen la interfície i el visor.
- `validate.js` comprova compatibilitat, orientació, volum, mida i recuperació.

Projecte d’[ortogra.fi](https://ortogra.fi/) amb llicència MIT. El document generat inclou els avisos de Three.js, Earcut i fflate.
