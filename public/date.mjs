export const dayKey = (date = new Date()) => new Date(date.getTime()+9*3600000).toISOString().slice(0,10);
export const shiftDay = (day, n) => new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
// 게시글 표시 기간: 오늘 포함 평일(월~금) 기준 RECENT_WEEKDAYS일. 토·일은 날짜 수에 넣지 않지만 그 사이 주말에 올라온 글도 표시합니다.
export const RECENT_WEEKDAYS = 7;
const isWeekend = day => [0,6].includes(new Date(day+'T00:00:00Z').getUTCDay());
export const recentStart = (today=dayKey(), weekdays=RECENT_WEEKDAYS) => { let day=today, count=isWeekend(today)?0:1; while(count<weekdays){ day=shiftDay(day,-1); if(!isWeekend(day)) count++; } return day; };
export const recent = (date, today=dayKey()) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= recentStart(today) && date <= today;
export const todayMeals = (meals, today=dayKey()) => meals.filter(x=>x.date===today&&['중식','석식'].includes(x.type));
export const weekDays = (today=dayKey()) => { const n=new Date(today+'T00:00:00Z').getUTCDay();const monday=shiftDay(today,-((n+6)%7));return Array.from({length:7},(_,i)=>shiftDay(monday,i)); };
// 수집 간격: 평일(월~금) 한국 시간 7~18시는 15분, 그 외 시간과 주말은 1시간. 그 외 시간이라도 7시가 되면 바로 수집합니다.
export const busyHours = (ms=Date.now()) => { const d=new Date(ms+9*3600000), day=d.getUTCDay(), hour=d.getUTCHours(); return day>=1&&day<=5&&hour>=7&&hour<18; };
export const nextCollection = start => { const quarter=900000, hourLater=start+3600000; if(busyHours(start+quarter))return start+quarter; for(let t=Math.ceil((start+1)/quarter)*quarter;t<hourLater;t+=quarter)if(busyHours(t))return t; return hourLater; };
// 다음 예정 수집 시각에서 15분이 더 지나도 새 자료가 없으면 지연으로 봅니다.
export const collectionLate = (lastSuccess, now=Date.now()) => now > nextCollection(lastSuccess) + 900000;
