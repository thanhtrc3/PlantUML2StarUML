const fs = require('fs');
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
