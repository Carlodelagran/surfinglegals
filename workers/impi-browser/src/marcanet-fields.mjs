/** MARCANET 2.0: separa el contenido mostrado en la celda Denominación.
 * El sitio agrega en esa misma celda el subtítulo "Titulares".
 * No inferir datos jurídicos que no aparezcan en el listado.
 */
export function splitDenominationHolders(raw){
 const text=String(raw??"").replace(/\u00a0/g," ").replace(/\r/g,"").trim();
 // Solo interpretar el rótulo propio del sitio, con mayúscula inicial.
 const match=/(?:\n\s*|\s+)Titulares\s*:?\s+/u.exec(text);
 if(!match)return {denominacion:text,titular:""};
 const denominacion=text.slice(0,match.index).trim();
 const titular=text.slice(match.index+match[0].length).trim();
 // Ante un HTML inesperado, no convertir a marca ni al titular en un dato inventado.
 if(!denominacion||!titular)return {denominacion:text,titular:""};
 return {denominacion,titular};
}
