// Handgezeichnete Symbole und Bilder
export const IC={
  learn:'<path d="M12 6.4C9.6 4.7 6 4.4 2.8 5v13.2c3.3-.5 6.700 0 9.200 1.600 2.600-1.700 6-2.200 9.300-1.700V4.900C18 4.400 14.500 4.800 12 6.400zM12 6.600v13M5.500 8.700c1.500-.2 2.800 0 4 .5M5.600 12c1.400-.2 2.700 0 3.900.5M14.600 9.300c1.200-.5 2.500-.7 3.900-.5M14.700 12.600c1.200-.5 2.400-.7 3.800-.6"/>',
  rev:'<path d="M19.700 10.300C18.900 6.600 15.700 4 12 4.100 8.900 4.200 6.300 6 5.100 8.600M4.600 4.600l.3 4.300 4.200-.5M4.300 13.700c.8 3.700 4 6.300 7.700 6.200 3.100-.1 5.700-1.900 6.900-4.500M19.400 19.500l-.3-4.300-4.200.5"/>',
  alt:'<path d="M5 3.300c4-.3 6.500-.2 9.800 0l.2 5M5 3.300C4.700 9 4.800 15 5.100 20.800c3 .2 5 .2 7.200 0M8 7.600h4M7.900 11.300h3.500M20.500 9.200l-7.300 8.300-.8 3.300 3.200-1.200 7-8.200z"/>',
  final:'<path d="M5.500 21.300C5.300 15 5.400 9 5.600 3.400M5.700 4.300c3-1.600 5.400.9 8 .8 1.900 0 3.400-.7 5-1.300-.8 2-1.200 3.500-1.100 4.900.1 1.700.8 3 1.400 4.400-2.300.9-4.200 1.200-6.300.6-2.300-.7-4.300-1.500-6.900.2"/>',
  cup:'<path d="M4 10.200c.1 3.300.3 6 1.700 8.100 2.700.7 6.100.7 8.700 0 1.400-2.100 1.700-4.800 1.800-8.100-4 .3-8.200.3-12.200 0zM16.100 11.500c2.700-.8 4.600.4 4.300 2.300-.3 2-2.500 2.700-4.900 2.300M3 21c4.700.4 9.500.4 14.200 0M7.300 7.300c-1-1.300 1-2.200.1-3.700M11.700 7.300c-1-1.300 1-2.200.1-3.700"/>'};
IC.sr=IC.rev;
export const ic=k=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[k]||''}</svg>`;
export const DESK='<svg class="doodle" viewBox="0 0 300 104" aria-hidden="true"><path fill="#cf4b3a" d="M22 84l74-2 2 12-75 2z"/><path fill="#5b8fc7" d="M30 71l62 1-1 11-62 1z"/><path fill="var(--paper2)" d="M92 74c-2 2-2 5 0 7M96 84c-2 3-2 6 0 9"/><circle cx="59" cy="46" r="22" fill="var(--paper2)"/><path d="M59 32v14l9 6M43 63l-5 7M75 63l5 7M41 26c-5-4 4-13 10-9M77 26c5-4-4-13-10-9M59 21v-5M55 15h8"/><path fill="var(--paper2)" d="M133 72l34-1-4 24-26 1z"/><path fill="#5da862" d="M150 71c-3-14-14-20-23-19 1 11 10 18 23 19zM150 71c3-15 13-23 24-22 0 12-9 20-24 22zM150 70c-8-12-7-27 0-36 8 10 8 24 0 36z"/><path d="M150 70V46"/><path fill="#F6CF5B" d="M224 52l-7-32 4-8 6 6 5 33z"/><path fill="#cf4b3a" d="M238 51V17l4-8 5 8v34z"/><path fill="#5da862" d="M253 52l8-32 7-5 1 8-8 31z"/><path fill="#5b8fc7" d="M216 52c18 3 34 3 52 0l-3 43c-16 2-31 2-46 0z"/><path d="M219 64c16 3 32 3 47 0M4 97c98-2 196 2 292-1"/></svg>';
export const CUPW='<svg class="doodle" data-css="width:120px" viewBox="0 0 120 110" aria-hidden="true"><path fill="var(--sun)" d="M34 12c18 2 34 2 52 0 0 28-7 46-22 50l1 14 12 5v7H43v-7l12-5 1-14C41 58 34 40 34 12z"/><path d="M34 20c-14-4-22 2-18 14 3 10 12 15 24 15M86 20c14-4 22 2 18 14-3 10-12 15-24 15"/><path fill="var(--pop)" d="M36 88h48l3 14H33z"/><path d="M12 6l3 6M108 4l-3 7M103 62l6 4M15 64l-6 4"/></svg>';
export const TIPS=['Erst abfragen, dann nachlesen.','Handy weg, Fenster auf, los.','Lieber ein Fall mehr als eine Seite mehr.','Erklär es laut, als wäre ich neu im Fach.','Fang mit dem an, was du nicht magst.','Kurz und oft schlägt lang und selten.','Fehler von gestern zuerst anschauen.'];
// Strichliste: ein Strich pro Stunde
export function tallySVG(min){
  let p='',x=6; const n=Math.floor(min/60), r=(min%60)/60;
  for(let i=0;i<n;i++){ if(i%5===4){p+=`M${x-54} 50L${x} 12`;x+=14;} else {p+=`M${x} 8L${x+1} 56`;x+=13;} }
  if(r>=.25){p+=`M${x} ${56-48*r}L${x+1} 56`;x+=13;}
  return p?`<svg viewBox="0 0 ${x} 64" aria-hidden="true"><path d="${p}"/></svg>`:'';
}
