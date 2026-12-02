pal({
  k:"#241b19", t:"#4b2b21", b:"#684131", s:"#8b563a", c:"#ac7048",
  d:"#bd8556", e:"#ce985f", h:"#dba66d", j:"#efba7b", q:"#b68354", Q:"#b28b61",
  m:"#4c5048", n:"#7c846f", o:"#a3a38a", p:"#cfcaad",
  u:"#6b4938", v:"#876546", w:"#c0986b", x:"#d1ac7c", y:"#c09c71",
});

sprite("forest-sign", {w:164,h:66}, c => {
  const random = c.rng(61);
  c.poly([10,12,14,8,149,8,155,11,159,18,159,59,154,63,9,63,4,59,4,19], "k");
  c.poly([12,13,17,10,147,10,153,14,157,20,157,58,153,62,11,62,7,58,7,21], "t");
  c.poly([14,14,19,11,146,11,151,15,155,20,155,57,150,61,14,61,9,56,9,21], "c");
  c.poly([16,14,148,14,152,20,152,55,148,59,16,59,12,55,12,21], "d");
  c.hline(20,12,126,"j");
  c.hline(17,16,131,"e");
  c.hline(15,60,134,"b");
  c.hline(17,61,130,"s");
  c.vline(10,22,29,"h");
  c.vline(154,20,33,"s");
  for (const y of [20,35,51]) {
    c.hline(14,y,135,"q");
    c.hline(18,y-1,127,"e");
  }
  for (let stripe=0; stripe<60; stripe++) {
    const x=17+Math.floor(random()*121);
    const y=16+Math.floor(random()*35);
    const length=Math.min(145-x,3+Math.floor(random()*26));
    c.hline(x,y,length,['e','q','d','q'][stripe%4]);
  }
  c.poly([22,1,45,1,48,4,47,10,43,13,23,12,20,9,20,5],"k");
  c.poly([116,1,139,1,142,4,141,10,137,13,117,12,114,9,114,5],"k");
  for (const x of [22,116]) {
    c.rect(x,3,22,7,"m");
    c.rect(x+1,3,20,4,"n");
    c.hline(x+2,3,18,"p");
    c.hline(x+2,5,18,"o");
    c.px(x+3,8,"m");
    c.px(x+18,8,"m");
  }
  for (const x of [17,145]) {
    c.rect(x,24,2,2,"b");
    c.px(x,23,"j");
    c.rect(x,45,2,2,"b");
    c.px(x,44,"h");
  }
});
sprite("prayer-sign", {base:"forest-sign",swap:{s:"u",c:"v",d:"w",e:"x",h:"y",q:"Q"}});
