# Terra a peces · Beta

[Taller de geografia](https://terra.ortogra.fi/) per inventar paisatges a l’aula. Les formes del relleu es generen al navegador. No cal cap compte ni es consulta cartografia real.

## Primer repte

Obre **Costa** i selecciona B1. Canvia la badia amb les fletxes. Quina variant triaries per protegir un port del vent de mar? Gira el tauler i explica en què t’has fixat. Després prova de canviar un vèrtex i observa quines peces es modifiquen alhora.

A **Illa**, construeix una serralada, tres badies i un arxipèlag al nord-est. Pots separar les peces per inspeccionar les unions. Durant la sessió pots alternar els dos taulers sense perdre els canvis.

## Recuperar una composició

**Desa tauler** baixa un JSON amb la versió del generador, les mides, els vèrtexs i la forma i variant de cada peça. **Obre tauler** permet recuperar-lo en un altre dispositiu. També accepta el fitxer `composicio.json` extret del ZIP del pilot. Guarda el JSON abans de tancar el navegador.

## Peces

La beta genera peces de 50 × 50 mm. Pots descarregar la peça seleccionada en STL o el tauler en un ZIP amb un STL per peça i el JSON. Importa cada STL com a objecte independent al 100 % i distribueix els objectes a la placa. Tots comparteixen l’origen local. Els colors orienten la lectura al visor. L’STL és monocrom.

La compatibilitat de les vores i el tancament de les malles tenen proves digitals. L’encaix físic, els jocs i la resistència encara s’han de validar. [Properes línies de treball](ROADMAP.md).

## Desenvolupament

Amb Node 24 i pnpm 11, executa `pnpm install --frozen-lockfile`, `pnpm test` i `pnpm build`. Obre `docs/index.html` en un navegador amb WebGL 2. El document és autònom i també funciona fora de línia. GitHub Pages publica la carpeta `docs` de `main`.

- `land.js` defineix el relleu i les vores compartides.
- `mesh.js` construeix els sòlids i escriu STL binari.
- `composition.js` gestiona el format de recuperació.
- `template.html` i `app.js` contenen la interfície i el visor.
- `validate.js` comprova compatibilitat, orientació, volum, mida i recuperació.

Projecte d’[ortogra.fi](https://ortogra.fi/) amb llicència MIT. El document generat inclou els avisos de Three.js, Earcut i fflate.
