// Stable indices for the garage, controller and time trial ghosts.
const roster=[
 {name:'Pip',number:'07',skin:0xff8708,shade:0xff5716,paint:0xff3151,trim:0xffcc18,leaf:0x74d225},
 {name:'Bram',number:'23',skin:0x9162ff,shade:0x5422a6,paint:0x7643ff,trim:0x1af6e0,leaf:0x4af5c3},
 {name:'Zing',number:'45',skin:0x99ec14,shade:0x308315,paint:0x00d7aa,trim:0xffed39,leaf:0xff9a0a},
 {name:'Lulu',number:'99',skin:0xfa417f,shade:0xbb115c,paint:0x128aff,trim:0xff4c8e,leaf:0x37e49c},
 {name:'Nubbs',number:'11',skin:0xe0ab62,shade:0xb47832,paint:0xffa31a,trim:0xe8402f,leaf:0x9fd35a},
 {name:'Mo & Jo',plural:true,number:'22',skin:0xc4102f,shade:0x8c0826,paint:0xfff0d2,trim:0xd3123c,leaf:0x8ad653}
]
function winnerTitle(p){
 const driver=roster[p.id]
 return driver.name.toUpperCase()+(driver.plural?' WIN!':' WINS!')
}
