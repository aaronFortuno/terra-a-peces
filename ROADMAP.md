# Cotes, peces i connexions

## Què es pot combinar a la beta 0.2

Cada punt de la graella fixa la cota comuna de fins a quatre tessel·les. Les alçades són mil·límetres des de la base i serveixen per construir paisatges inventats. No equivalen a una escala geogràfica.

| Vèrtex | Cota | Ús |
| --- | ---: | --- |
| Mar | 4,40 | Superfície marina i costes |
| Plana | 6,35 | Interior, ribera i platja |
| Muntanya | 14 | Massís, coll i vessant |
| Alta muntanya | 23 | Cims i carenes, amb cotes interiors variables |
| Estany de muntanya | 15,50 | Aigua plana compartida per les peces que envolten el vèrtex |

Un costat es llegeix d’un vèrtex a l’altre. Les dues peces que el comparteixen utilitzen el mateix perfil. Si girem una peça física, cal comprovar els dos extrems en el sentit correcte i el perfil sencer. El fet que dues peces tinguin el mateix nom o els mateixos encaixos mecànics no garanteix la continuïtat del paisatge.

| Extrems | Perfils disponibles | Continuïtat |
| --- | --- | --- |
| Tots | Natural | Uneix els dos extrems amb un perfil que depèn de les cotes |
| Mar i terra ferma | Més terra, més mar o penya-segat | Canvia el punt de pas de la costa o concentra el desnivell en 6,5 mm |
| Plana i plana | Riu | Pas central d’uns 3,8 mm d’ample amb aigua a 5,45 mm |
| Dues muntanyes de qualsevol altitud | Coll o vall en U | Pas central a 12 o 10,2 mm |
| Un o dos vèrtexs d’estany | Natural | Superfície d’aigua a la cota de l’estany |

El selector de formes permet canviar l’interior amb les mateixes vores. Inclou mar obert, illa, arxipèlag, cap, badia, cala, platja, costa, estret, penya-segat, plana, serralada, cim, coll, vall glacial, estany, riu i meandre. Algunes combinacions només admeten una forma. Les variants canvien el detall interior. Un riu pot entrar per un costat, fer una corba, travessar una plana o trobar-se amb altres braços. Els cursos són esquemàtics i encara no simulen una xarxa de drenatge.

Les peces individuals fan 50 × 50 mm. Un bloc rectangular de dues, tres o quatre peces comparteix una sola base. Té una mitja ranura de papallona per cada tram exterior de 50 mm, amb fondària de 2,6 mm. Un solc superior opcional de 0,3 mm ressegueix les divisions internes i s’atura abans del perímetre. Les proves de malla no acrediten l’ajust físic.

Els taulers v1 conserven les seves tres cotes, les formes i les triangulacions antigues per reimprimir-los. Els perfils nous requereixen v2. Guarda el JSON, especialment si has editat una illa aleatòria.

## Properes famílies i proves

1. **Aigua i costa.** Connectar font, afluent, confluència, cascada, sortida d’estany, aiguamoll, delta i estuari amb ports d’entrada i sortida a cotes compatibles. Evitar que el riu circuli pendent amunt. Afegir istme, península, fiord i cordó litoral. Provar un riu entre plana i desembocadura a més de dues peces.
2. **Muntanya.** Vall fluvial en V, circ glacial, altiplà, congost, carena contínua, volcà i estanys en terrasses. Per a cingleres verticals o balmes caldrà geometria addicional. El perfil actual admet pendents forts i una sola cota per punt.
3. **Variació i intercanvi.** Generació aleatòria més enllà de les illes, amb objectius pedagògics. Indicar els quatre perfils a la fitxa de la peça i filtrar un inventari compatible amb girs. Conservar les versions anteriors dels generadors.
4. **Colors.** Separar aigua, terra, vegetació i roca en volums tancats per a 3MF. Fer servir l’estany elevat per comprovar que l’aigua no depèn del nivell del mar. Després, arbres, nuclis urbans i vies amb punts d’unió entre peces.
5. **Safates i lots.** Peces de 50, 60 o 70 mm. Safates amb separadors de 2 mm i perímetre d’1 mm per sumar 2 mm entre safates. Reservar allotjaments sense separadors per als blocs múltiples. Estudiar les papallones sota la base de les safates i validar jocs i resistència abans de fabricar lots.

Amb costat L i joc lateral j per banda, N cel·les ocupen N × (L + 2j + 2) mm. Sense joc, 4 × 4 de 50 mm fan 208 mm i 3 × 3 de 70 mm fan 216 mm. Cal distingir el lot de peces soltes de la safata, tenir en compte separació i marge de placa i dividir el lot quan calgui.
