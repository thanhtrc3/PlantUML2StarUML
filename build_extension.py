import os
import re

if not os.path.exists("staruml-plantuml-importer"):
    os.makedirs("staruml-plantuml-importer")

# Read script.js up to "// UI Interaction"
with open("script.js", "r", encoding="utf-8") as f:
    script_js = f.read()

core_plantuml = script_js.split("// UI Interaction")[0]

# Read mermaid2staruml.js, removing generateId as it's already in core_plantuml
with open("mermaid2staruml.js", "r", encoding="utf-8") as f:
    mermaid_js = f.read()

mermaid_js = re.sub(r'function generateId\(\) \{[\s\S]*?\}', '', mermaid_js, count=1).strip()

# Create parser.js
with open("staruml-plantuml-importer/parser.js", "w", encoding="utf-8") as f:
    f.write(core_plantuml)
    f.write("\n")
    f.write(mermaid_js)
    f.write("\n\n")
    f.write("exports.parsePlantUML = parsePlantUML;\n")
    f.write("exports.parseMermaidSequenceDiagram = parseMermaidSequenceDiagram;\n")

# Create package.json
package_json = """{
  "name": "staruml-plantuml-mermaid",
  "version": "1.0.0",
  "description": "Convert PlantUML and Mermaid sequence diagrams to StarUML directly",
  "main": "main.js",
  "staruml": {
    "title": "PlantUML & Mermaid Importer",
    "menus": [
      {
        "id": "tools",
        "items": [
          {
            "id": "plantuml.import",
            "command": "plantuml:import",
            "name": "Import PlantUML / Mermaid..."
          }
        ]
      }
    ],
    "commands": [
      {
        "id": "plantuml:import",
        "name": "PlantUML/Mermaid: Import",
        "description": "Import sequence diagram from PlantUML or Mermaid"
      }
    ]
  }
}
"""
with open("staruml-plantuml-importer/package.json", "w", encoding="utf-8") as f:
    f.write(package_json)

# Create main.js
main_js = """const fs = require('fs');
const path = require('path');
const os = require('os');
const parser = require('./parser');

function handleImport() {
    app.dialogs.showTextDialog("Nhập mã PlantUML hoặc Mermaid vào đây (bắt đầu bằng @startuml hoặc sequenceDiagram):", "").then(function ({buttonId, returnValue}) {
        if (buttonId === 'ok' && returnValue) {
            try {
                let mdjObject;
                if (returnValue.trim().startsWith('sequenceDiagram')) {
                    mdjObject = parser.parseMermaidSequenceDiagram(returnValue);
                } else {
                    let type = 'class';
                    if (returnValue.includes('->') && !returnValue.includes('class ')) type = 'sequence';
                    mdjObject = parser.parsePlantUML(returnValue, type);
                }
                
                if (mdjObject && mdjObject.ownedElements && mdjObject.ownedElements.length > 0) {
                    const fragment = mdjObject.ownedElements[0];
                    const tempPath = path.join(os.tmpdir(), 'import_temp.mfj');
                    fs.writeFileSync(tempPath, JSON.stringify(fragment, null, 2), 'utf8');
                    
                    try {
                        const project = app.project.getProject();
                        app.commands.execute("project:import-fragment", tempPath);
                        app.dialogs.showInfoDialog("Nhập sơ đồ thành công! Sơ đồ mới đã được thêm vào Project hiện tại.");
                    } catch (importErr) {
                        app.dialogs.showErrorDialog("Lỗi khi import vào StarUML: " + importErr.message);
                    }
                } else {
                    app.dialogs.showErrorDialog("Không thể trích xuất cấu trúc Model từ mã vừa nhập.");
                }
            } catch (err) {
                app.dialogs.showErrorDialog("Lỗi khi phân tích mã: " + err.message);
            }
        }
    });
}

function init() {
    app.commands.register('plantuml:import', handleImport);
}

exports.init = init;
"""
with open("staruml-plantuml-importer/main.js", "w", encoding="utf-8") as f:
    f.write(main_js)

print("Files created successfully.")



