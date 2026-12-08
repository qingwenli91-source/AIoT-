// 第二階段第 2 課：餐點接單 + 冷凍冷藏庫存管理
let purchaseMode='manual';
let modeStats={manual:{count:0,qty:0,cost:0},smart:{count:0,qty:0,cost:0}};
let day = 1;
let money = 500;
let level = 1;
let exp = 0;
let equipment = {freezer:1, fridge:1};
let dailyEquipment = 0;
const thresholds = [0,100,250,500,1000];
const titles = ['新手速食店','社區人氣餐廳','專業速食餐廳','知名速食品牌','美式速食大亨'];
const upgrades = {freezer:[{capacity:150,cost:0},{capacity:250,cost:200},{capacity:400,cost:400}],fridge:[{capacity:180,cost:0},{capacity:300,cost:150},{capacity:450,cost:300}]};
function levelFor(x){return thresholds.filter(t=>x>=t).length;}
function renderGrowth(){
  level=levelFor(exp);
  $('level').textContent=level;
  $('growthTitle').textContent=titles[level-1];
  $('expText').textContent=level===5?`${exp} EXP｜最高等級`:`${exp} / ${thresholds[level]} EXP`;
  $('expBar').style.width=(level===5?100:(exp-thresholds[level-1])/(thresholds[level]-thresholds[level-1])*100)+'%';
  $('dailyEquipment').textContent='$'+dailyEquipment;
  for(const key of ['freezer','fridge']){
    const lv=equipment[key],next=upgrades[key][lv],btn=$(key+'Upgrade');
    $(key+'UpgradeInfo').textContent=`Lv.${lv}｜容量 ${storageCapacity[key]} 份`;
    btn.textContent=!next?'已達最高級':`升級 Lv.${lv+1}｜$${next.cost}｜需餐廳 Lv.${lv+1}`;
    btn.disabled=!next||level<lv+1||money<next.cost;
  }
}
function upgradeStorage(key){
  const lv=equipment[key],next=upgrades[key][lv];
  if(!next||level<lv+1||money<next.cost)return;
  money-=next.cost;dailyEquipment+=next.cost;equipment[key]++;
  storageCapacity[key]=next.capacity;
  $('upgradeMessage').textContent=`成功升級！新容量 ${next.capacity} 份，支出 $${next.cost}`;
  updateStatus();displayInventory();saveGame();
}

let orderCount = 0;
let revenue = 0;
let currentOrder = null;
let gameStarted = false;
let dailyPurchases = 0;
let totalProfit = 0;
let totalRevenue = 0;
let totalPurchases = 0;
let totalRent = 0;
let totalSpoilageValue = 0;
let dailyHistory = [];
let salesToday = {};
let trackedFromDay = 1;
const DAILY_RENT = 35;
const SAVE_KEY = 'american_fastfood_tycoon_v4';

// 每個數字代表遊戲中的「份數」
const inventory = {
  chicken: {name:'雞肉',emoji:'🍗',quantity:20,storage:'freezer'},
  beef: {name:'牛肉',emoji:'🥩',quantity:20,storage:'freezer'},
  nuggets: {name:'雞塊',emoji:'🍗',quantity:30,storage:'freezer'},
  fries: {name:'薯條',emoji:'🍟',quantity:30,storage:'freezer'},
  shrimp: {name:'冷凍蝦',emoji:'🍤',quantity:20,storage:'freezer'},
  lettuce: {name:'生菜',emoji:'🥬',quantity:30,storage:'fridge'},
  hotSauce: {name:'辣醬',emoji:'🌶️',quantity:20,storage:'fridge'},
  mayo: {name:'沙拉醬',emoji:'🥗',quantity:20,storage:'fridge'},
  bbq: {name:'BBQ 醬',emoji:'🍖',quantity:20,storage:'fridge'},
  mustard: {name:'芥末醬',emoji:'🟡',quantity:20,storage:'fridge'},
  water: {name:'水',emoji:'💧',quantity:30,storage:'fridge'}
};

// 食譜：完成一份餐點需要消耗的食材
const menu = [
  {name:'🥩 牛肉潛艇堡',price:12,recipe:{beef:1,lettuce:1,bbq:1}},
  {name:'🍗 雞肉潛艇堡',price:11,recipe:{chicken:1,lettuce:1,mayo:1}},
  {name:'🍗 炸雞塊',price:7,recipe:{nuggets:1,hotSauce:1}},
  {name:'🍟 薯條',price:5,recipe:{fries:1,mustard:1}},
  {name:'🍤 炸蝦',price:9,recipe:{shrimp:1,mayo:1}}
];

// 採購單價（遊戲用美元／份）
const purchasePrices = {chicken:3,beef:4,nuggets:2,fries:1,shrimp:3,lettuce:1,hotSauce:1,mayo:1,bbq:1,mustard:1,water:1};
const storageCapacity = {freezer:150,fridge:180};
const purchaseHistory = [];
const $ = id => document.getElementById(id);
function usedCapacity(storage){
  return Object.values(inventory).filter(item=>item.storage===storage).reduce((sum,item)=>sum+item.quantity,0);
}
function displayCapacity(){
  for(const [storage,label] of [['freezer','freezer'],['fridge','fridge']]){
    const used=usedCapacity(storage),max=storageCapacity[storage];
    $(label+'Capacity').textContent=`已使用 ${used} / ${max} 份｜剩餘空間 ${max-used} 份`;
    $(label+'Bar').style.width=(used/max*100)+'%';
  }
}
function displayPurchasePreview(){
  const key=$('purchaseItem').value,qty=Number($('purchaseQty').value);
  if(!inventory[key])return;
  const price=purchasePrices[key],storage=inventory[key].storage;
  $('purchasePreview').textContent=Number.isSafeInteger(qty)&&qty>0
    ?`單價 $${price} × ${qty} 份 = $${price*qty}｜${storage==='freezer'?'冷凍庫':'冷藏庫'}剩餘空間 ${storageCapacity[storage]-usedCapacity(storage)} 份`
    :'請輸入大於 0 的整數數量';
}
function setupPurchase(){
  Object.entries(inventory).forEach(([key,item])=>{
    const option=document.createElement('option');
    option.value=key;option.textContent=`${item.emoji} ${item.name}（$${purchasePrices[key]}/份）`;
    $('purchaseItem').appendChild(option);
  });
  $('purchaseItem').addEventListener('change',displayPurchasePreview);
  $('purchaseQty').addEventListener('input',displayPurchasePreview);
  $('purchaseBtn').addEventListener('click',()=>{
    const key=$('purchaseItem').value,qty=Number($('purchaseQty').value),item=inventory[key];
    if(!item)return;
    if(!Number.isSafeInteger(qty)||qty<=0||qty>999){$('purchaseMessage').textContent='⚠️ 請輸入 1～999 的整數份數';return;}
    const cost=qty*purchasePrices[key],free=storageCapacity[item.storage]-usedCapacity(item.storage);
    if(qty>free){$('purchaseMessage').textContent=`⚠️ ${item.storage==='freezer'?'冷凍庫':'冷藏庫'}容量不足！只剩 ${free} 份空間`;return;}
    if(cost>money){$('purchaseMessage').textContent=`⚠️ 資金不足！需要 $${cost}，目前只有 $${money}`;return;}
    money-=cost;item.quantity+=qty;dailyPurchases+=cost;totalPurchases+=cost;
    purchaseHistory.unshift({name:item.name,qty,cost,day,mode:purchaseMode});
    modeStats[purchaseMode].count++;modeStats[purchaseMode].qty+=qty;modeStats[purchaseMode].cost+=cost;
    $('purchaseMessage').textContent=`✅ 成功採購 ${item.name} ${qty} 份，花費 $${cost}`;
    const log=$('purchaseLog');log.replaceChildren();
    purchaseHistory.slice(0,12).forEach(record=>{
      const li=document.createElement('li');li.textContent=`第 ${record.day} 天｜${record.name} × ${record.qty}｜支出 $${record.cost}`;log.appendChild(li);
    });
    updateStatus();displayInventory();saveGame();
    if(currentOrder!==null){
      const missing=missingIngredients(currentOrder);
      $('orderWarning').textContent=missing.length?'⚠️ 庫存不足：'+missing.join('、'):'✅ 食材充足，可以製作';
      $('completeOrderBtn').disabled=missing.length>0;
    }
  });
  displayPurchasePreview();
}

function displayMenu(){
  $('menuList').innerHTML='';
  menu.forEach(item=>{
    const div=document.createElement('div');
    div.className='menu-item';
    div.textContent=`${item.name} — $${item.price}`;
    $('menuList').appendChild(div);
  });
}

function displayInventory(){
  $('freezerList').innerHTML='';
  $('fridgeList').innerHTML='';
  Object.values(inventory).forEach(item=>{
    const div=document.createElement('div');
    div.className='inventory-item'+(item.quantity===0?' empty':item.quantity<=5?' low':'');
    const name=document.createElement('div');
    name.textContent=`${item.emoji} ${item.name}`;
    const count=document.createElement('small');
    count.textContent=`剩餘 ${item.quantity} 份${item.quantity===0?'｜已用完':item.quantity<=5?'｜庫存偏低':''}`;
    div.append(name,count);
    $(item.storage==='freezer'?'freezerList':'fridgeList').appendChild(div);
  });
  displayCapacity();
  displayPurchasePreview();
}

function updateStatus(){
  $('day').textContent=day;
  $('money').textContent=money;
  $('level').textContent=level;
  $('orderCount').textContent=orderCount;
  $('revenue').textContent=revenue;
  $('dailyRevenue').textContent='$'+revenue;
  $('dailyPurchases').textContent='$'+dailyPurchases;
  $('dailyOrders').textContent=orderCount;
  renderGrowth();
  renderAI();
  renderFinal();
}

function missingIngredients(order){
  return Object.entries(order.recipe)
    .filter(([key,needed])=>inventory[key].quantity<needed)
    .map(([key,needed])=>`${inventory[key].name}（需要 ${needed}，剩 ${inventory[key].quantity}）`);
}

$('startBtn').addEventListener('click',()=>{
  gameStarted=true;
  $('message').textContent='🎉 餐廳正式開幕！';
  $('startBtn').textContent='營業中';
  $('startBtn').disabled=true;
  $('newOrderBtn').disabled=false;
  $('endDayBtn').disabled=false;
  saveGame();
});

$('newOrderBtn').addEventListener('click',()=>{
  if(!gameStarted||currentOrder!==null)return;
  currentOrder=menu[Math.floor(Math.random()*menu.length)];
  renderAI();
  saveGame();
  $('customerOrder').textContent=`👤 客人想要：${currentOrder.name}（$${currentOrder.price}）`;
  const missing=missingIngredients(currentOrder);
  $('orderWarning').textContent=missing.length?'⚠️ 庫存不足：'+missing.join('、'):'✅ 食材充足，可以製作';
  $('completeOrderBtn').disabled=missing.length>0;
  $('newOrderBtn').disabled=true;
});

$('completeOrderBtn').addEventListener('click',()=>{
  if(currentOrder===null)return;
  const missing=missingIngredients(currentOrder);
  if(missing.length){
    $('orderWarning').textContent='⚠️ 庫存不足：'+missing.join('、');
    $('completeOrderBtn').disabled=true;
    return;
  }
  Object.entries(currentOrder.recipe).forEach(([key,needed])=>{
    inventory[key].quantity-=needed;
  });
  money+=currentOrder.price;
  revenue+=currentOrder.price;
  totalRevenue+=currentOrder.price;
  orderCount+=1;
  exp+=10;
  salesToday[currentOrder.name]=(salesToday[currentOrder.name]||0)+1;
  $('message').textContent=`✅ 完成 ${currentOrder.name}，收入 $${currentOrder.price}`;
  currentOrder=null;
  $('customerOrder').textContent='目前沒有客人，請迎接下一位！';
  $('orderWarning').textContent='';
  $('completeOrderBtn').disabled=true;
  $('newOrderBtn').disabled=false;
  updateStatus();
  displayInventory();
  saveGame();
});

function renderDailyHistory(){
  const list=$('dailyHistory');list.replaceChildren();
  if(dailyHistory.length===0){const li=document.createElement('li');li.textContent='尚無結算紀錄';list.appendChild(li);return;}
  dailyHistory.slice().reverse().forEach(r=>{
    const li=document.createElement('li');
    li.textContent=`第 ${r.day} 天｜收入 $${r.revenue}｜採購 $${r.purchases}｜租金 $${r.rent}｜損耗估值 $${r.spoilage}｜設備支出 $${r.equipmentSpend??0}｜當日損益 ${r.profit<0?'-':''}$${Math.abs(r.profit)}`;
    list.appendChild(li);
  });
}
function renderPurchaseHistory(){
  const log=$('purchaseLog');log.replaceChildren();
  if(!purchaseHistory.length){const li=document.createElement('li');li.textContent='尚無採購紀錄';log.appendChild(li);return;}
  purchaseHistory.slice(0,12).forEach(r=>{
    const li=document.createElement('li');li.textContent=`第 ${r.day} 天｜${r.name} × ${r.qty}｜支出 $${r.cost}`;log.appendChild(li);
  });
}
function saveGame(showNotice=false){
  const state={version:7,modeStats,salesToday,trackedFromDay,exp,equipment,dailyEquipment,day,money,level,orderCount,revenue,currentOrderName:currentOrder?.name??null,
    gameStarted,dailyPurchases,totalProfit,totalRevenue,totalPurchases,totalRent,totalSpoilageValue,
    dailyHistory,purchaseHistory,quantities:Object.fromEntries(Object.entries(inventory).map(([k,v])=>[k,v.quantity]))};
  try{
    localStorage.setItem(SAVE_KEY,JSON.stringify(state));
    if(showNotice)$('saveMessage').textContent='✅ 已儲存於此瀏覽器';
  }catch(e){$('saveMessage').textContent='⚠️ 無法儲存，請確認瀏覽器允許本機儲存';}
}
function restoreGame(){
  let state;
  try{state=JSON.parse(localStorage.getItem(SAVE_KEY)||'null');}catch(e){return false;}
  if(!state||![4,5,6,7].includes(state.version)||!state.quantities)return false;
  const nonnegative=['orderCount','revenue','dailyPurchases','totalRevenue','totalPurchases','totalRent','totalSpoilageValue'];
  if(!Number.isSafeInteger(state.day)||state.day<1||!Number.isSafeInteger(state.level)||state.level<1||
    nonnegative.some(k=>!Number.isSafeInteger(state[k])||state[k]<0)||
    !Number.isSafeInteger(state.totalProfit)||!Number.isSafeInteger(state.money)||!Array.isArray(state.dailyHistory)||!Array.isArray(state.purchaseHistory)||
    Object.keys(inventory).some(k=>!Number.isSafeInteger(state.quantities[k])||state.quantities[k]<0))return false;
  const restoredEquipment=state.version>=5?state.equipment:{freezer:1,fridge:1};
  const restoredExp=state.version>=5?state.exp:10*(state.orderCount+state.dailyHistory.reduce((n,r)=>n+(Number.isSafeInteger(r.orders)?r.orders:0),0));
  const restoredSpend=state.version>=5?state.dailyEquipment:0;
  if(!Number.isSafeInteger(restoredExp)||restoredExp<0||!Number.isSafeInteger(restoredSpend)||restoredSpend<0||!restoredEquipment||['freezer','fridge'].some(k=>!Number.isInteger(restoredEquipment[k])||restoredEquipment[k]<1||restoredEquipment[k]>3||restoredEquipment[k]>levelFor(restoredExp)))return false;
  for(const storage of ['freezer','fridge']){
    const total=Object.entries(inventory).reduce((n,[k,v])=>n+(v.storage===storage?state.quantities[k]:0),0);
    if(total>upgrades[storage][restoredEquipment[storage]-1].capacity)return false;
  }
  if(state.version===7 && state.modeStats) modeStats=state.modeStats;
  exp=restoredExp;equipment=restoredEquipment;dailyEquipment=restoredSpend;
  for(const k of ['freezer','fridge'])storageCapacity[k]=upgrades[k][equipment[k]-1].capacity;
  day=state.day;money=state.money;level=state.level;orderCount=state.orderCount;revenue=state.revenue;
  gameStarted=!!state.gameStarted;dailyPurchases=state.dailyPurchases;totalProfit=state.totalProfit;
  totalRevenue=state.totalRevenue;totalPurchases=state.totalPurchases;totalRent=state.totalRent;
  totalSpoilageValue=state.totalSpoilageValue;
  dailyHistory=state.dailyHistory.slice(-100);purchaseHistory.splice(0,purchaseHistory.length,...state.purchaseHistory.slice(0,100));
  Object.entries(inventory).forEach(([k,v])=>v.quantity=state.quantities[k]);
  trackedFromDay=state.version>=6?state.trackedFromDay:state.day+1;
  salesToday=state.version>=6?(state.salesToday||{}):{};
  currentOrder=menu.find(x=>x.name===state.currentOrderName)||null;
  if(gameStarted){$('startBtn').textContent='營業中';$('startBtn').disabled=true;$('endDayBtn').disabled=false;}
  $('newOrderBtn').disabled=!gameStarted||currentOrder!==null;
  if(currentOrder){
    $('customerOrder').textContent=`👤 客人想要：${currentOrder.name}（$${currentOrder.price}）`;
    const missing=missingIngredients(currentOrder);
    $('orderWarning').textContent=missing.length?'⚠️ 庫存不足：'+missing.join('、'):'✅ 食材充足，可以製作';
    $('completeOrderBtn').disabled=missing.length>0;
  }
  $('message').textContent='📂 已載入上次的遊戲進度';
  return true;
}
$('endDayBtn').addEventListener('click',()=>{
  if(!gameStarted)return;
  if(currentOrder!==null){$('dailyMessage').textContent='⚠️ 還有一筆未完成訂單，請先完成或補貨';return;}
  const losses=[['lettuce',2],['hotSauce',1],['mayo',1],['bbq',1],['mustard',1]];
  let spoilage=0;
  const details=[];
  losses.forEach(([key,limit])=>{
    const lost=Math.min(inventory[key].quantity,limit);
    inventory[key].quantity-=lost;
    spoilage+=lost*purchasePrices[key];
    if(lost)details.push(`${inventory[key].name} ${lost} 份`);
  });
  money-=DAILY_RENT;
  totalRent+=DAILY_RENT;
  totalSpoilageValue+=spoilage;
  const profit=revenue-dailyPurchases-DAILY_RENT-spoilage;
  totalProfit+=profit;
  dailyHistory.push({day,revenue,purchases:dailyPurchases,rent:DAILY_RENT,spoilage,profit,equipmentSpend:dailyEquipment,orders:orderCount,sales:day>=trackedFromDay?{...salesToday}:null});
  $('dailyMessage').textContent=`📊 第 ${day} 天結算：營業額 $${revenue}－採購 $${dailyPurchases}－租金 $${DAILY_RENT}－損耗估值 $${spoilage}＝${profit<0?'-':''}$${Math.abs(profit)}。損耗：${details.join('、')||'無'}。累計損益 ${totalProfit<0?'-':''}$${Math.abs(totalProfit)}。進入第 ${day+1} 天！`;
  salesToday={};
  day+=1;orderCount=0;revenue=0;dailyPurchases=0;dailyEquipment=0;
  $('purchaseMessage').textContent='';
  renderDailyHistory();updateStatus();displayInventory();saveGame();
});
$('saveBtn').addEventListener('click',()=>saveGame(true));
$('resetBtn').addEventListener('click',()=>{
  if(!confirm('確定要刪除這個瀏覽器的遊戲存檔並重新開始嗎？此操作無法復原。'))return;
  try{localStorage.removeItem(SAVE_KEY);}catch(e){}
  location.reload();
});
$('freezerUpgrade').addEventListener('click',()=>upgradeStorage('freezer'));
$('fridgeUpgrade').addEventListener('click',()=>upgradeStorage('fridge'));
restoreGame();
renderDailyHistory();renderPurchaseHistory();

displayMenu();
setupPurchase();
displayInventory();
updateStatus();


// 第六課：需求預測與受限補貨建議（非 LLM）
function buildPlan(){
  const history=dailyHistory.filter(r=>r.sales && r.day>=trackedFromDay).slice(-3);
  const sample=history.length;
  const demand={},sold={};
  for(const m of menu){
    sold[m.name]=history.reduce((n,r)=>n+(r.sales[m.name]||0),0);
    const average=sample?sold[m.name]/sample:0;
    for(const [k,q] of Object.entries(m.recipe)) demand[k]=(demand[k]||0)+average*q;
  }
  const loss={lettuce:2,hotSauce:1,mayo:1,bbq:1,mustard:1};
  const rows=Object.entries(inventory).map(([key,item])=>{
    const forecast=sample?Math.ceil(demand[key]||0):0;
    const pending=currentOrder?.recipe[key]||0;
    const target=sample?Math.ceil((demand[key]||0)*1.3)+(demand[key]>0?(loss[key]||0):0)+pending:Math.max(pending,key in demand?5:0);
    return {key,item,forecast,target,need:Math.max(0,target-item.quantity),pending,qty:0};
  });
  const free={freezer:Math.max(0,storageCapacity.freezer-usedCapacity('freezer')),fridge:Math.max(0,storageCapacity.fridge-usedCapacity('fridge'))};
  let budget=Math.max(0,money-DAILY_RENT),cost=0;
  // 優先滿足未完成訂單，再依缺貨比例分配剩餘預算
  const priority=rows.slice().sort((a,b)=>(b.pending>b.item.quantity)-(a.pending>a.item.quantity)||(b.need/Math.max(1,b.target)-a.need/Math.max(1,a.target)));
  for(const r of priority){const price=purchasePrices[r.key];r.qty=Math.min(r.need,free[r.item.storage],Math.floor(budget/price));free[r.item.storage]-=r.qty;budget-=r.qty*price;cost+=r.qty*price;}
  return {rows,sample,sold,cost};
}
function renderAI(){
  const plan=buildPlan();
  $('aiBasis').textContent=plan.sample?`使用最近 ${plan.sample} 個完整營業日；30% 安全庫存，另計預期冷藏損耗及待完成訂單。`:'尚無完整銷售歷史：暫以每種有用途的食材 5 份為最低庫存，並考慮待完成訂單。';
  const body=$('aiRows');body.replaceChildren();
  for(const r of plan.rows){const tr=document.createElement('tr');for(const v of [r.item.name,r.item.quantity,plan.sample?r.forecast:'—',r.target,r.need,r.qty,'$'+r.qty*purchasePrices[r.key]]){const td=document.createElement('td');td.textContent=v;tr.appendChild(td);}body.appendChild(tr);}
  const top=Object.entries(plan.sold).sort((a,b)=>b[1]-a[1])[0];
  const advice=[];
  if(plan.sample&&top[1]>0)advice.push(`熱門餐點：${top[0]}（樣本期間 ${top[1]} 份）`);
  const shortages=plan.rows.filter(r=>r.need>r.qty);if(shortages.length)advice.push('受資金或容量限制，未能完全補足：'+shortages.map(r=>r.item.name).join('、'));
  const excess=plan.rows.filter(r=>r.item.storage==='fridge'&&plan.sample&&r.item.quantity>Math.max(5,r.target*2)&&r.key!=='water');if(excess.length)advice.push('冷藏庫存偏高，建議暫緩採購：'+excess.map(r=>r.item.name).join('、'));
  if(money<DAILY_RENT)advice.push('現金不足以支付下一筆租金，優先完成可供應的訂單。');
  const recent=dailyHistory.slice(-3);if(recent.length){const avg=recent.reduce((n,r)=>n+r.profit,0)/recent.length;advice.push(`最近 ${recent.length} 天平均遊戲損益 $${avg.toFixed(1)}；${avg<0?'控制採購與損耗。':'維持合理庫存。'}`);}
  advice.push('水尚未用於現有菜單，不建議主動補貨。');
  $('aiAdvice').replaceChildren();for(const a of advice){const li=document.createElement('li');li.textContent=a;$('aiAdvice').appendChild(li);}
  $('aiTotal').textContent=`建議採購 $${plan.cost}｜採購後現金 $${money-plan.cost}｜預留租金 $${DAILY_RENT}`;
  $('aiBuy').disabled=plan.cost===0;
}
$('aiRefresh').addEventListener('click',renderAI);
$('aiBuy').addEventListener('click',()=>{
  const plan=buildPlan();if(!plan.cost||!confirm(`確定依建議採購，合計 $${plan.cost}？`))return;
  purchaseMode='smart';try{for(const r of plan.rows.filter(r=>r.qty>0)){$('purchaseItem').value=r.key;$('purchaseQty').value=r.qty;$('purchaseBtn').click();}}finally{purchaseMode='manual';}
  $('aiMessage').textContent=`已執行建議採購，合計 $${plan.cost}`;renderAI();
});

function renderFinal(){
 const goals=[['餐廳 Lv.5',level,5],['累計訂單',Math.floor(exp/10),100],['冷凍庫 Lv.3',equipment.freezer,3],['冷藏庫 Lv.3',equipment.fridge,3],['累計遊戲損益',totalProfit,500],['現金',money,1000]];
 $('goals').replaceChildren(...goals.map(([n,v,t])=>{const li=document.createElement('li');li.textContent=`${v>=t?'✓':'○'} ${n}：${v} / ${t}`;return li;}));
 $('winStatus').textContent=goals.every(([,v,t])=>v>=t)?'🏆 挑戰達成！美式速食大亨，可繼續經營。':'挑戰進行中';
 $('kpis').innerHTML=[['現金',money],['累計營業額',totalRevenue],['已結算遊戲損益',totalProfit],['累計訂單',Math.floor(exp/10)]].map(([n,v])=>`<div class="summary-tile">${n}<strong>${v}</strong></div>`).join('');
 const h=dailyHistory.slice(-14),svg=$('trend');svg.replaceChildren();
 const add=(tag,attrs,txt)=>{const el=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);if(txt!==undefined)el.textContent=txt;svg.appendChild(el);};
 if(!h.length)add('text',{x:320,y:130,'text-anchor':'middle'},'尚無結算資料');else{const lo=Math.min(0,...h.map(r=>r.profit)),hi=Math.max(1,...h.map(r=>Math.max(r.revenue,r.profit))),y=v=>220-(v-lo)/(hi-lo)*190,x=i=>55+i*560/Math.max(1,h.length-1);for(let j=0;j<=4;j++){const v=lo+(hi-lo)*j/4;add('line',{x1:55,x2:615,y1:y(v),y2:y(v),stroke:'#ddd'});add('text',{x:48,y:y(v)+4,'text-anchor':'end','font-size':11},Math.round(v));}for(const [key,color] of [['revenue','#e67e22'],['profit','#2563a6']]){add('polyline',{points:h.map((r,i)=>`${x(i)},${y(r[key])}`).join(' '),fill:'none',stroke:color,'stroke-width':3});h.forEach((r,i)=>add('circle',{cx:x(i),cy:y(r[key]),r:3,fill:color}));}h.forEach((r,i)=>add('text',{x:x(i),y:245,'text-anchor':'middle','font-size':10},'D'+r.day));}
 const sold=menu.map(m=>[m.name,(salesToday[m.name]||0)+dailyHistory.reduce((a,r)=>a+(r.sales?.[m.name]||0),0)]).sort((a,b)=>b[1]-a[1]);$('ranking').innerHTML=sold.map(([n,v])=>`<div class="rank">${n}：${v} 份<div class="rankbar" style="width:${100*v/Math.max(1,sold[0][1])}%"></div></div>`).join('');
 $('actualComparison').innerHTML=['manual','smart'].map(k=>`<p>${k==='manual'?'人工':'智慧'}：${modeStats[k].count} 筆｜${modeStats[k].qty} 份｜$${modeStats[k].cost}</p>`).join('');
}
function experiment(target,smart){
 const stock={chicken:20,beef:20,nuggets:30,fries:30,shrimp:20,lettuce:30,hotSauce:20,mayo:20,bbq:20,mustard:20,water:30};let cash=500,cost=0,waste=0,sales=0,miss=0,requests=0,cogs=0;const hist=[];const losses={lettuce:2,hotSauce:1,mayo:1,bbq:1,mustard:1};const keys=Object.keys(stock).filter(k=>k!=='water');
 for(let d=0;d<14;d++){const usage={};for(const k of keys){const avg=hist.length?hist.slice(-3).reduce((a,r)=>a+(r[k]||0),0)/Math.min(3,hist.length):0;const goal=smart?(hist.length?Math.ceil(avg*1.3)+(avg>0?(losses[k]||0):0):5):target;const storage=inventory[k].storage;const space=(storage==='freezer'?150:180)-Object.keys(stock).filter(j=>inventory[j].storage===storage).reduce((a,j)=>a+stock[j],0);const q=Math.max(0,Math.min(goal-stock[k],space,Math.floor((cash-35)/purchasePrices[k])));stock[k]+=q;cash-=q*purchasePrices[k];cost+=q*purchasePrices[k];}
 for(let i=0;i<12+(d*7)%13;i++){const m=menu[(i*7+d*3+Math.floor(i/3))%menu.length];requests++;if(Object.entries(m.recipe).some(([k,q])=>stock[k]<q)){miss++;continue;}for(const [k,q] of Object.entries(m.recipe)){stock[k]-=q;usage[k]=(usage[k]||0)+q;cogs+=q*purchasePrices[k];}cash+=m.price;sales+=m.price;}hist.push(usage);for(const [k,q] of Object.entries(losses)){const n=Math.min(stock[k],q);stock[k]-=n;waste+=n*purchasePrices[k];}cash-=35;}
 return [cost,waste,`${miss}/${requests} (${(100*miss/requests).toFixed(1)}%)`,sales-cogs-waste-14*35,Object.values(stock).reduce((a,b)=>a+b,0),cash];
}
$('runExperiment').addEventListener('click',()=>{const t=Number($('manualTarget').value);if(!Number.isInteger(t)||t<0||t>40){$('experimentResult').textContent='請輸入 0～40 的整數';return;}const a=experiment(t,false),b=experiment(t,true);$('experimentResult').innerHTML='<table class="ai-table"><thead><tr><th>指標</th><th>人工</th><th>智慧</th></tr></thead><tbody>'+['採購支出 ($)','損耗估值 ($)','缺貨率','模擬損益 ($)','剩餘庫存 (份)','剩餘現金 ($)'].map((n,i)=>`<tr><td>${n}</td><td>${a[i]}</td><td>${b[i]}</td></tr>`).join('')+'</tbody></table><p>實驗損益＝收入－已售食材成本－損耗－租金，與主遊戲簡化損益口徑不同。智慧組為簡化策略，不完全等同主遊戲補貨引擎。</p>';});
