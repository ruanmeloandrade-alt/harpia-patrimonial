import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {addMonth,rate,schedule,balances} from '../src/features/condominiums/ledger.ts';
const base={kind:'lease',id:'a',amount:100000,charges:10000,due_date:'2024-01-31',end_date:'2025-12-31',split_bp:8900,increase_bp:500,interest_bp:100,fine_bp:200,fee_bp:1000,owner_name:'A'};
test('end of month and annual adjustment',()=>{
 assert.equal(addMonth('2024-01-31',1),'2024-02-29');assert.equal(addMonth('2024-01-31',13),'2025-02-28');
 const due=schedule([base],'2025-01-31')[12];
 assert.equal(due.date,'2025-01-31');assert.equal(due.total,115000);assert.equal(due.adjusted,true);
});
test('overdue components, payment and reversals',()=>{
 const due=schedule([base],'2024-03-01')[0];
 assert.deepEqual([due.late,due.interest,due.fine,due.fee,due.total],[30,1100,2200,11000,124300]);
 const paid={...base,kind:'receipt',source_id:'a',id:'p'};
 assert.equal(schedule([base,paid],'2024-03-01')[0].date,'2024-02-29');
 assert.equal(schedule([base,{...paid,archived:true}],'2024-03-01')[0].date,'2024-01-31');
});
test('cash and landlord split',()=>{
 const r=balances([{...base,kind:'receipt'},{...base,kind:'bill',amount:7100,settled_on:'2024-02-15'},{...base,kind:'bill',amount:1000},{...base,kind:'transfer',amount:80000}]);
 assert.equal(r.net,12900);assert.equal(r.unpaid,1000);assert.equal(r.owners.get('A'),9000);assert.equal(rate(1,5000),1);
});
