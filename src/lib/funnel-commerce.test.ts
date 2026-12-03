import { describe,it,expect } from 'vitest';
import { withOfferBumps } from './funnel-commerce';
describe('Vínculos de bumps no funil',()=>{
  it('importa todos os bumps da oferta e preserva nós/conexões existentes sem duplicar',()=>{
    const checkout={id:'checkout',position:{x:10,y:20},data:{nodeType:'checkout',offerId:'o1'}};
    const sale={id:'sale',position:{x:600,y:20},data:{nodeType:'conversion',label:'Vendas'}};
    const offer={id:'o1',orderBumps:[{id:'b1',name:'Bump 1',productId:'p2',offerId:'ob1'},{id:'b2',name:'Bump 2'}]};
    const original=[{id:'edge',source:'checkout',target:'sale',type:'smoothstep'}];
    const result=withOfferBumps([checkout,sale],original,checkout,offer,'sale');
    expect(result.nodes).toHaveLength(4);expect(result.edges).toHaveLength(5);expect(result.nodes[1]).toBe(sale);
    expect(result.nodes[2].data).toMatchObject({parentOfferId:'o1',orderBumpId:'b1',productId:'p2'});
    const again=withOfferBumps(result.nodes,result.edges,checkout,offer,'sale');expect(again).toEqual(result);
  });
});
