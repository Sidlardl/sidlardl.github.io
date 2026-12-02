// Comparison arithmetic only. Quantities must come from the curated source record.
// This does not classify market prices, compare quality or change the original offer.
export function unitPrice(offer){
 if(!offer||!['produce','groceries'].includes(offer.category)||typeof offer.amount!=='number'||!Number.isFinite(offer.amount)||offer.amount<=0||typeof offer.currency!=='string'||!/^[A-Z]{3}$/.test(offer.currency))return null;
 const quantity=offer.quantity;
 if(!quantity||typeof quantity.value!=='number'||!Number.isFinite(quantity.value)||quantity.value<=0||typeof quantity.unit!=='string')return null;
 const scale={g:[.001,'kg'],kg:[1,'kg'],ml:[.001,'l'],l:[1,'l'],piece:[1,'Stück']}[quantity.unit];
 if(!scale)return null;
 const units=quantity.value*scale[0];
 if(!Number.isFinite(units)||units<=0||units===1)return null;
 const amount=offer.amount/units;
 return Number.isFinite(amount)&&amount>0?{amount,currency:offer.currency,unit:scale[1]}:null;
}
