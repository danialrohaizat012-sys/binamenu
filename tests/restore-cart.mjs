import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
const code = ts.transpileModule(readFileSync("components/order/readCart.ts","utf8"),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {readCart}=await import("data:text/javascript;base64,"+Buffer.from(code).toString("base64"));
const line={key:"1",item_id:"i",name:"Kopi",unit:7,quantity:1,note:"",options:[{group:"Gula",choice:"Kurang",price:0}]};
for(const raw of [null,"{","null","{}","[null]"]) assert.deepEqual(readCart(raw),[]);
assert.deepEqual(readCart(JSON.stringify([line,null,{...line,options:[null]},{...line,quantity:21},{...line,unit:"NaN"}])),[line]);
console.log("PASS cart restoration");
