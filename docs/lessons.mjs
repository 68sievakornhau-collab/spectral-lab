const activities = [
  ['สีและสเปกตรัม', 'เปรียบเทียบสีที่เห็นกับแสงที่สารดูดกลืน',
    'สีที่เห็นเกี่ยวข้องกับแสงที่ผ่านตัวอย่าง ส่วนยอดบนกราฟแสดงช่วงที่ดูดกลืนมาก',
    ['ตัวอย่าง','สีที่สังเกต','λmax (nm)','ช่วงสีที่ดูดกลืน'],
    'สีที่เห็นและช่วงที่ดูดกลืนมากสัมพันธ์กันอย่างไร?'],
  ['ความเข้มข้นและการดูดกลืน', 'ดูว่าค่า A เปลี่ยนอย่างไรเมื่อความเข้มข้นเปลี่ยน',
    'เปรียบเทียบ A ที่ความยาวคลื่นเดียวกันและใช้ระยะทางเดินแสงเท่ากัน',
    ['ตัวอย่าง','ความเข้มข้น (mol/L)','ความยาวคลื่น (nm)','A'],
    'เมื่อความเข้มข้นเพิ่มขึ้น ค่า A เปลี่ยนไปในทิศทางใด?'],
  ['กฎของเบียร์–แลมเบิร์ต', 'ตรวจความสัมพันธ์เชิงเส้นระหว่าง A และความเข้มข้น',
    'ที่ความยาวคลื่นคงที่ A = εℓc ภายใต้เงื่อนไขที่กฎใช้ได้ โดย ℓ คือระยะทางเดินแสง',
    ['สารมาตรฐาน','ความเข้มข้น (mol/L)','ระยะทางเดินแสง (cm)','A ที่ความยาวคลื่นคงที่'],
    'เมื่อพล็อต A กับความเข้มข้น จุดเรียงเป็นเส้นตรงในช่วงใด?'],
  ['ความยาวคลื่น λmax', 'หาตำแหน่งยอดของสเปกตรัมรวม',
    'λmax คือตำแหน่งที่ A ของเส้นรวมสูงสุดในช่วงที่ศึกษา',
    ['ตัวอย่าง','ช่วงที่ศึกษา (nm)','λmax (nm)','Amax'],
    'หากยอดอยู่ตรงขอบกราฟ จะตรวจอย่างไรว่าพบยอดจริง?'],
  ['องค์ประกอบเกาส์เซียน', 'แยกผลของความสูง ตำแหน่ง และความกว้างของพีก',
    'สเปกตรัมรวมในแบบจำลองนี้เป็นผลบวกของสองพีกและเส้นฐาน พีกสามารถซ้อนทับกันได้',
    ['พีก','H','μ (nm)','σ (nm)','FWHM (nm)'],
    'เมื่อพีกซ้อนทับกัน λmax ของเส้นรวมอยู่ตรงกับ μ ของพีกใดเสมอหรือไม่?']
];

const container = document.getElementById('lessonActivities');
for (const [title, objective, principle, columns, question] of activities) {
  const lesson = document.createElement('details');
  lesson.className = 'card';
  const heading = document.createElement('summary');
  heading.textContent = title;
  const source = document.createElement('label');
  source.textContent = 'แหล่งข้อมูล ';
  const sourceInput = document.createElement('select');
  for (const label of ['เลือกแหล่งข้อมูล','ทดลองภายใต้การดูแลของครู','ชุดข้อมูลสาธิตจากครู']) {
    sourceInput.add(new Option(label));
  }
  source.append(sourceInput);
  const tableWrap = document.createElement('div');
  tableWrap.className = 'report-table';
  const table = document.createElement('table');
  const header = table.createTHead().insertRow();
  for (const column of columns) {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = column;
    header.append(th);
  }
  const body = table.createTBody();
  const addRow = () => {
    const row = body.insertRow();
    for (const column of columns) {
      const input = document.createElement('input');
      input.setAttribute('aria-label', column + ' แถว ' + body.rows.length);
      row.insertCell().append(input);
    }
  };
  addRow();
  addRow();
  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'secondary';
  add.textContent = 'เพิ่มแถว';
  add.onclick = addRow;
  tableWrap.append(table);
  const answer = document.createElement('label');
  answer.textContent = question;
  const notes = document.createElement('textarea');
  notes.rows = 3;
  answer.append(notes);
  const description = [objective,principle].map((value,index) => {
    const p = document.createElement('p');
    const strong = document.createElement('strong');
    strong.textContent = index === 0 ? 'วัตถุประสงค์' : 'หลักการ';
    p.append(strong, ' ' + value);
    return p;
  });
  lesson.append(heading, ...description, source, tableWrap, add, answer);
  container.append(lesson);
}
