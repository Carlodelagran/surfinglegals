import test from "node:test";
import assert from "node:assert/strict";
import {splitDenominationHolders} from "../_lib/marcanet-fields.mjs";

test("separa denominación y titulares del listado real de MARCANET",()=>{
 assert.deepEqual(splitDenominationHolders("RENO Titulares IMPORTARENO, S.A. DE C.V., ARTRA TRANSMISIONES, S.A. DE C.V."),
  {denominacion:"RENO",titular:"IMPORTARENO, S.A. DE C.V., ARTRA TRANSMISIONES, S.A. DE C.V."});
 assert.deepEqual(splitDenominationHolders("RENOBAT\nTitulares\nRECUPERADORA DE ACUMULADORES, S.A. DE C.V."),
  {denominacion:"RENOBAT",titular:"RECUPERADORA DE ACUMULADORES, S.A. DE C.V."});
});
test("conserva marcas cuando el sitio no identifica titulares",()=>{
 assert.deepEqual(splitDenominationHolders("RETRO GAME FEST"),{denominacion:"RETRO GAME FEST",titular:""});
 assert.deepEqual(splitDenominationHolders("TITULARES DE UNA MARCA"),{denominacion:"TITULARES DE UNA MARCA",titular:""});
 assert.deepEqual(splitDenominationHolders("RENO Titulares"),{denominacion:"RENO Titulares",titular:""});
});
test("tolera espacios y separadores sin inventar un estatus",()=>{
 assert.deepEqual(splitDenominationHolders(" RENOBRA  Titulares:  GIUSEPPE GALLO DE LA ROCHA "),
 {denominacion:"RENOBRA",titular:"GIUSEPPE GALLO DE LA ROCHA"});
});
