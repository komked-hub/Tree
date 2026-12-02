pal({
  k:"#202321", d:"#542d2b", t:"#834235", r:"#b45a43", o:"#d67956", O:"#ec9766", P:"#ffc08c",
  b:"#3b2825", T:"#603d34", B:"#8a5941", q:"#cb9375",
  g:"#263b2d", m:"#36583d", G:"#47754d", j:"#66964d", v:"#8ab75a", J:"#b7d97a", V:"#e3e991",
  s:"#2c4550", S:"#435a65", c:"#57747a", h:"#739490", H:"#a4ad87",
  y:"#fbd36c", Y:"#ffe989", a:"#dc7841", A:"#eea857", W:"#fff9b4",
});

const sprout = {w:64,h:80};
const sapling = {w:94,h:117};
const picture = {w:148,h:202};

function clayPot(c,x,y,w,h,rim,body,light,shine) {
  const mid=x+Math.floor(w/2);
  const ry=Math.max(5,Math.floor(w*.13));
  c.ellipse(mid,y+h+1,Math.floor(w*.43),2,"d");
  c.poly([x+3,y+3,x+w-4,y+3,x+w-7,y+h-5,x+w-12,y+h,x+11,y+h,x+6,y+h-5],"k");
  c.poly([x+5,y+3,x+w-6,y+4,x+w-9,y+h-6,x+w-13,y+h-2,x+12,y+h-2,x+8,y+h-7],body);
  c.poly([x+6,y+5,x+16,y+7,x+17,y+h-5,x+13,y+h-3,x+9,y+h-8],light);
  c.poly([x+w-16,y+7,x+w-5,y+3,x+w-9,y+h-6,x+w-15,y+h-2,x+w-18,y+h-2],rim);
  c.hline(x+14,y+h-2,w-28,"t");
  c.ellipse(mid,y,Math.floor(w/2),ry+1,"k");
  c.ellipse(mid,y,Math.floor(w/2)-2,ry,rim);
  c.ellipse(mid,y-1,Math.floor(w/2)-5,ry-2,"b");
  c.ellipse(mid-1,y,Math.floor(w/2)-9,ry-4,"T");
  c.hline(x+12,y-ry+2,w-23,shine);
  c.hline(x+10,y+ry-1,w-20,light);
  c.hline(x+15,y+ry+1,w-30,rim);
  c.rect(x+8,y+1,3,4,shine);
  c.hline(x+17,y-1,7,"B");
  c.hline(mid+6,y+1,10,"B");
  c.px(mid-4,y+2,"q");
}

sprite("sprout-pot",sprout,c=> {
  clayPot(c,10,56,44,21,"r","o","O","P");
  c.hline(18,62,27,"o");
  c.hline(21,76,22,"r");
});

sprite("sprout-stem",sprout,c=> {
  c.line(33,58,32,27,"g",5);
  c.line(32,43,35,31,"G",4);
  c.line(32,56,32,29,"v",2);
  c.line(31,32,23,26,"m",3);
  c.line(33,37,43,28,"G",3);
  c.line(33,57,33,48,"j",1);
});

sprite("sprout-leaf-left",sprout,c=> {
  c.poly([32,34,25,34,17,31,11,26,7,18,7,7,15,6,24,10,31,18,32,28],"g");
  c.poly([30,31,22,31,14,25,10,17,10,9,16,9,22,12,28,18,29,26],"j");
  c.poly([28,28,21,25,16,20,13,14,13,10,18,11,24,14,27,20],"J");
  c.line(14,12,29,31,"m",1);
  c.line(18,20,24,20,"v");
  c.hline(11,8,7,"V");
});

sprite("sprout-leaf-right",sprout,c=> {
  c.poly([34,37,35,29,43,22,51,20,57,23,61,28,63,35,55,37,48,35,42,34],"g");
  c.poly([37,33,39,28,46,24,52,23,57,26,60,32,55,34,49,31,44,31],"j");
  c.poly([39,30,44,25,50,24,54,24,57,27,58,29,53,29,48,27,43,29],"J");
  c.line(37,34,48,26,"m");
  c.line(48,26,58,30,"G");
  c.hline(48,24,7,"V");
});

sprite("sapling-pot",sapling,c=> {
  clayPot(c,20,91,55,24,"t","r","o","P");
  c.hline(30,99,34,"O");
  c.hline(34,111,29,"o");
  for (const x of [34,39,44,50,55,60]) {
    c.px(x,105,"P");
    c.px(x+1,106,"O");
    c.px(x,107,"d");
  }
  c.hline(35,91,7,"j");
  c.hline(55,92,8,"G");
});

sprite("sapling-trunk",sapling,c=> {
  const branches = [
    [[46,94],[47,76],[44,66],[46,50],[47,26]],
    [[46,76],[53,61],[61,50],[70,41]],
    [[44,72],[36,56],[27,48],[21,36]],
    [[45,54],[37,42],[34,31]],
    [[46,57],[55,42],[62,25]]
  ];
  for (const [index,points] of branches.entries()) {
    for (let i=1;i<points.length;i++) {
      c.line(...points[i-1],...points[i],"g",index===0?8:5);
      c.line(...points[i-1],...points[i],index%2?"T":"B",index===0?5:3);
      c.line(points[i-1][0]-1,points[i-1][1],points[i][0]-1,points[i][1],"q",1);
    }
  }
  c.hline(41,92,14,"B");
  c.line(45,90,39,94,"T",2);
  c.line(49,89,55,93,"T",2);
});

function crown(c,x,y,clusters,seed) {
  const random=c.rng(seed);
  for (const [dx,dy,rx,ry] of clusters) {
    const atX=x+dx;
    const atY=y+dy;
    c.ellipse(atX+1,atY+1,rx,ry,"g");
    c.ellipse(atX,atY,Math.max(1,rx-1),Math.max(1,ry-1),"m");
    for(let i=0;i<rx*2;i++) {
      const xx=(random()*2-1)*(rx-1);
      const yy=(random()*2-1)*(ry-1);
      if ((xx/rx)**2+(yy/ry)**2>.86) continue;
      const shade=yy<0?"jvj":"GGj";
      c.hline(Math.round(atX+xx-1),Math.round(atY+yy),2+i%3,shade[i%3]);
      c.px(Math.round(atX+xx),Math.round(atY+yy-1),yy<0&&i%5===0?"J":"j");
      if (i%12===0) c.px(Math.round(atX+xx+1),Math.round(atY+yy-2),"V");
    }
  }
}

sprite("sapling-crown-left",sapling,c=> {
  crown(c,25,36,[[-7,0,12,8],[0,-9,10,8],[10,0,12,9],[-12,7,9,5],[4,9,14,6]],323);
});
sprite("sapling-crown-right",sapling,c=> {
  crown(c,67,34,[[-4,-8,13,6],[8,-3,13,9],[10,6,9,6],[-8,8,8,5],[-10,0,11,7]],727);
});
sprite("sapling-crown-top",sapling,c=> {
  crown(c,46,22,[[-8,-4,11,9],[1,-9,12,8],[12,-2,10,8],[7,6,10,6],[-5,5,14,6]],911);
});

function rock(c,x,y,w,h) {
  c.poly([x,y,x+3,y-h+7,x+8,y-h+2,x+w-12,y-h,x+w-3,y-h+7,x+w,y-2,x+w-4,y+2,x+4,y+1],"g");
  c.poly([x+1,y-2,x+5,y-h+8,x+9,y-h+4,x+w-12,y-h+2,x+w-5,y-h+7,x+w-2,y-3],"S");
  c.poly([x+7,y-h+5,x+w-12,y-h+2,x+w-6,y-h+6,x+w-13,y-h+9,x+5,y-h+10],"h");
  c.poly([x+4,y-3,x+7,y-h+9,x+w-13,y-h+9,x+w-10,y-h+13,x+w-3,y-3],"c");
  c.line(x+13,y-h+8,x+17,y-2,"s",2);
  c.line(x+w-10,y-h+10,x+w-12,y-3,"S");
  c.hline(x+8,y-h+4,7,"j");
  c.hline(x+13,y-h+6,8,"G");
  c.px(x+w-16,y-h+3,"J");
}

sprite("forest-rocks",picture,c=> {
  rock(c,3,185,38,31);
  rock(c,12,195,36,29);
  rock(c,31,194,18,12);
  rock(c,105,159,36,37);
  rock(c,121,162,23,22);
  rock(c,105,180,19,9);
});

function blooms(c,arr) {
  for (const [x,y,height,drift,r] of arr) {
    const topX=x+drift;
    const topY=y-height;
    c.line(x,y,topX,topY,"m",2);
    c.line(x-1,y-2,topX,topY+2,"j",1);
    c.line(x-1,y-6,x-4,y-12,"G",2);
    c.line(x,y-9,x+4,y-13,"j",2);
    c.poly([topX-r,topY-1,topX-r+1,topY-3,topX-1,topY-2,topX,topY-r-1,
      topX+2,topY-r,topX+2,topY-1,topX+r,topY-2,topX+r+1,topY,topX+2,topY+2,
      topX+1,topY+4,topX-2,topY+2],"a");
    c.hline(topX-r+1,topY,2*r-1,"y");
    c.vline(topX,topY-r+1,r+2,"Y");
    c.px(topX-1,topY-1,"W");
    c.px(topX+2,topY+1,"A");
  }
}

sprite("forest-flowers-left",picture,c=> {
  blooms(c,[[22,201,18,-7,3],[31,200,26,-5,4],[38,200,16,4,4],[25,201,10,-8,2],
    [16,200,9,-4,2],[45,200,32,4,3],[27,201,21,-1,3],[54,201,13,3,2]]);
});
sprite("forest-flowers-right",picture,c=> {
  blooms(c,[[108,201,16,-3,3],[117,201,23,-4,4],[130,201,20,4,3],[138,201,29,2,4],
    [145,201,15,0,2],[114,201,8,-1,2],[126,201,11,5,2],[124,175,11,2,2],
    [136,165,13,-3,3],[146,176,16,-3,2]]);
});
sprite("forest-rays",picture,c=> {
  c.poly([37,0,43,0,121,180,82,180],"#ffe27d25");
  c.poly([52,0,57,0,138,167,108,168],"#fff29928");
  c.poly([66,0,70,0,148,108,145,131],"#ffe89320");
  c.poly([34,5,37,4,99,159,86,159],"#ffef9829");
  c.poly([49,0,54,0,86,106,59,104],"#ffe0881c");
  c.poly([56,0,59,0,116,125,98,125],"#ffffb425");
});
