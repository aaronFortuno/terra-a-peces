# Següent iteració del taller

La beta 0.1 conserva els dos taulers del pilot i les variants deterministes de 50 mm. Les propostes d’aquest document encara s’han de provar.

## 1. Vores compartides

Els vèrtexs fixen la cota comuna de fins a quatre peces. A cada aresta de la graella li correspondrà un únic perfil ordenat, llegit a la inversa per la veïna. El punt central permetrà que una vora entre dues planes tingui un barranc o una elevació. Per a un penya-segat convé especificar també l’amplada de la transició i la posició del salt. Una paret vertical real requerirà geometria addicional.

Conservar les variants interiors independents del perfil. Comprovar continuïtat en cota i material, inversió del perfil, quatre girs, unions de quatre peces i substitució d’una peça física sense reimprimir les veïnes. Distingir al visor quan s’edita la peça i quan es modifiquen les seves veïnes.

## 2. Alta muntanya i colors

Provar una vall glacial en U, un circ amb estany de superfície plana i una carena amb coll. El fons de la vall ha de continuar a la peça contigua. L’aigua d’un estany elevat és un bon control per separar el material de la cota. Començar amb quatre materials configurables i 3MF amb volums tancats per material, mantenint l’STL.

## 3. Safates i lots

Peces soltes de 50, 60 o 70 mm. Safates fixes amb separadors de 2 mm i perímetre d’1 mm per sumar 2 mm entre safates. Estudiar les papallones de Relleu Obert sota la base de les safates, amb prou material al voltant de la ranura. La retenció de les peces ha de permetre retirar-les a mà.

Amb costat L i joc lateral j per banda, N cel·les ocupen N × (L + 2j + 2) mm. Sense joc, 4 × 4 de 50 mm fan 208 mm i 3 × 3 de 70 mm fan 216 mm. Cal distingir el lot de peces soltes de la safata, tenir en compte separació i marge de placa i dividir el lot quan calgui.

## 4. Catàleg local

Partir del JSON versionat. Preservar el generador v1 per a reimpressions abans de canviar l’algorisme. Afegir llavors, mida, perfils d’aresta, materials, miniatura i inventari local de peces ja impreses. Mantenir l’intercanvi de fitxers sense comptes.
