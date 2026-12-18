// Freqüències per peça de 50 mm. L'escala canvia el tipus de paisatge,
// però no mou les cotes compartides ni canvia la resolució d'impressió.
export const landscapesByScale={
  local:{frequency:1.55,roughness:.65,valley:.235,bend:.038,spacing:2.9,height:2.35,
    description:'Turons amplis, riberes obertes i arbres individuals.'},
  regional:{frequency:3.4,roughness:1,valley:.17,bend:.063,spacing:1.95,height:1.42,
    description:'Carenes, valls fluvials i boscos en grups.'},
  continental:{frequency:6.4,roughness:1.25,valley:.12,bend:.085,spacing:1.3,height:.72,
    description:'Serralades ramificades, valls estretes i masses forestals.'}
};
