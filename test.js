const fs = require('fs');
let scriptContent = fs.readFileSync('script.js', 'utf8');
const document = {addEventListener: () => {}};
eval(scriptContent);

const puml = `
@startuml
usecase UC1
usecase UC2
UC1 .down.> UC2 : <<include>>
@enduml
`;

const mdj = parsePlantUML(puml);
console.log(JSON.stringify(mdj, null, 2));
