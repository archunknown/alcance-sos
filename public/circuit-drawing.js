import {connections} from './connections.js';

// Named supply rails keep the signal paths legible at presentation size.
export function circuitDrawing(){
  const blocks=[
    [39,36,109,153,'ESP32'],[349,36,100,82,'GPS · NEO-6M'],
    [349,126,100,89,'GSM · SIM800L'],[190,218,101,93,'Interfaz'],
    [39,217,95,72,'Pulsador SOS'],[349,231,100,74,'Zumbador'],
    [40,341,98,73,'Batería'],[190,333,125,90,'Alimentación']
  ];
  let ink=blocks.map(([x,y,w,h,label])=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="#1e302a" stroke="#6a7c70"/><text x="${x+7}" y="${y+16}" class="sheet-section">${label}</text>`).join('');
  function line(i,d,labels,terminals){
    const color=connections[i].color;
    ink+=`<g class="net drawn" data-net="${i}"><title>${connections[i].name}</title><path d="${d}" fill="none" stroke="transparent" stroke-width="11"/><path d="${d}" fill="none" stroke="${color}" stroke-width="1.7"/>`;
    for(const [x,y,label,anchor='start'] of labels)ink+=`<text x="${x}" y="${y}" text-anchor="${anchor}">${label}</text>`;
    for(const [x,y] of terminals)ink+=`<circle cx="${x}" cy="${y}" r="2.4" fill="${color}"/>`;
    ink+='</g>';
  }
  line(0,'M39 82H15V245H39',[[45,85,'27'],[45,249,'NO']],[[39,82],[39,245]]);
  line(1,'M39 273H17v9m-6 0h12m-10 3h8',[[45,277,'COM']],[[39,273]]);
  line(2,'M148 147H172V272H190',[[141,151,'25','end'],[197,276,'GATE']],[[148,147],[190,272]]);
  line(3,'M291 272H349',[[285,276,'DRAIN','end'],[356,276,'−']],[[291,272],[349,272]]);
  line(4,'M449 275H459v-10',[[441,279,'+','end'],[456,260,'5 V']],[[449,275]]);
  line(5,'M148 66H349',[[141,70,'16 / RX','end'],[355,70,'TX']],[[148,66],[349,66]]);
  line(6,'M148 120H211V202H182V247H190',[[141,124,'17 / TX','end'],[196,251,'TX IN']],[[148,120],[190,247]]);
  line(7,'M291 247H317V166H349',[[284,251,'TX OUT','end'],[356,170,'RX']],[[291,247],[349,166]]);
  line(8,'M148 95H244V150H349',[[141,99,'26 / RX','end'],[356,154,'TX']],[[148,95],[349,150]]);
  line(9,'M138 372H190',[[130,376,'+','end'],[198,376,'B+']],[[138,372],[190,372]]);
  line(10,'M138 399H190',[[130,403,'−','end'],[198,403,'B−']],[[138,399],[190,399]]);
  function ground(i,x,y,labelX,label,side){
    const endX=x+side*12;
    line(i,`M${x} ${y}h${side*12}v7m-6 0h12m-10 3h8`,[[labelX,y+4,label,side>0?'end':'start']],[[x,y]]);
  }
  function supply(i,x,y,internal,rail){
    line(i,`M${x} ${y}h13v-7`,[[x-6,y+4,internal,'end'],[x+16,y-5,rail]],[[x,y]]);
  }
  supply(11,148,177,'VIN','5 V');ground(12,39,165,45,'GND',-1);
  supply(13,449,67,'VCC','5 V');ground(14,449,97,443,'GND',1);
  supply(15,449,159,'VBAT','4 V');ground(16,449,195,443,'GND',1);
  ground(17,291,293,285,'GND',1);
  supply(11,315,363,'OUT 5 V','5 V');supply(15,315,385,'OUT 4 V','4 V');ground(12,315,405,309,'GND',1);
  return `<svg class="sheet wiring-drawing" viewBox="0 0 496 432" role="img" aria-label="Circuito entre módulos, alimentación y masa común">${ink}</svg>`;
}

