function generateId() {
    return 'AAAAA' + Math.random().toString(36).substring(2, 10).toUpperCase();
}

function parsePlantUML(puml, diagramType = 'class') {
    const lines = puml.split('\n');
    
    // Core model
    const project = {
        _type: "Project",
        _id: generateId(),
        name: "PlantUML_Import",
        ownedElements: [
            {
                _type: "UMLModel",
                _id: generateId(),
                _parent: { "$ref": null }, // Will set below
                name: diagramType === 'usecase' ? "UseCaseModel" : "ClassModel",
                ownedElements: []
            }
        ]
    };
    
    const model = project.ownedElements[0];
    model._parent = { "$ref": project._id };
    
    let currentContainer = null;
    const elementsMap = {}; // name -> id
    
    // Regex patterns
    const entityRegex = /^(abstract\s+class|class|interface|enum|actor|usecase)\s+"?([^"{]+)"?(?:\s+as\s+([a-zA-Z0-9_]+))?\s*\{?/;
    const attrRegex = /^(?:([+\-#~])\s*)?([a-zA-Z0-9_]+)(?:\s*:\s*([^=]*))?(?:\s*=\s*(.*))?$/;
    const opRegex = /^(?:([+\-#~])\s*)?([a-zA-Z0-9_]+)\((.*)\)(?:\s*:\s*(.*))?$/;
    const relRegex = /^"?([a-zA-Z0-9_]+)"?\s*(?:"([^"]+)")?\s*([<|.*o+]*(?:-[a-zA-Z]*){2,}[>|.*o+]*|[<|.*o+]*(?:\.[a-zA-Z]*){2,}[>|.*o+]*)\s*(?:"([^"]+)")?\s*"?([a-zA-Z0-9_]+)"?(?:\s*:\s*(.*))?$/;
    
    const visibilityMap = {
        '+': 'public',
        '-': 'private',
        '#': 'protected',
        '~': 'package'
    };

    lines.forEach(line => {
        line = line.trim();
        if (!line || line.startsWith('@') || line.startsWith("'") || line.startsWith("skinparam")) return;

        // 1. Match Entity (Class/Interface/Enum/Actor/UseCase)
        const entityMatch = line.match(entityRegex);
        if (entityMatch) {
            const typeStr = entityMatch[1];
            const name = entityMatch[2].trim();
            const alias = entityMatch[3] ? entityMatch[3].trim() : name;
            
            let mdjType = "UMLClass";
            if (typeStr === 'interface') mdjType = "UMLInterface";
            else if (typeStr === 'enum') mdjType = "UMLEnumeration";
            else if (typeStr === 'actor') mdjType = "UMLActor";
            else if (typeStr === 'usecase') mdjType = "UMLUseCase";
            
            currentContainer = {
                _type: mdjType,
                _id: generateId(),
                _parent: { "$ref": model._id },
                name: name,
                attributes: [],
                operations: []
            };
            
            if (typeStr === 'abstract class') {
                currentContainer.isAbstract = true;
            }
            
            model.ownedElements.push(currentContainer);
            elementsMap[alias] = currentContainer;
            elementsMap[name] = currentContainer;
            
            if (!line.includes('{')) {
                currentContainer = null;
            }
            return;
        }

        // 2. Close bracket
        if (line === '}') {
            currentContainer = null;
            return;
        }

        // 3. Match Attributes / Operations inside a container
        if (currentContainer) {
            // Try operation first
            const opMatch = line.match(opRegex);
            if (opMatch && !line.includes('--') && !line.includes('..')) { // avoid confusing with relations
                const vis = opMatch[1];
                const name = opMatch[2];
                const paramsStr = opMatch[3];
                const retType = opMatch[4];
                
                const operation = {
                    _type: "UMLOperation",
                    _id: generateId(),
                    _parent: { "$ref": currentContainer._id },
                    name: name,
                    visibility: vis ? visibilityMap[vis] || 'public' : 'public',
                    parameters: []
                };
                
                if (paramsStr) {
                    paramsStr.split(',').forEach(p => {
                        const pParts = p.split(':');
                        const pName = pParts[0].trim();
                        const pType = pParts[1] ? pParts[1].trim() : '';
                        operation.parameters.push({
                            _type: "UMLParameter",
                            _id: generateId(),
                            _parent: { "$ref": operation._id },
                            name: pName,
                            type: pType
                        });
                    });
                }
                
                if (retType) {
                    operation.parameters.push({
                        _type: "UMLParameter",
                        _id: generateId(),
                        _parent: { "$ref": operation._id },
                        name: "",
                        type: retType.trim(),
                        direction: "return"
                    });
                }
                
                currentContainer.operations.push(operation);
                return;
            }

            // Try attribute
            const attrMatch = line.match(attrRegex);
            if (attrMatch && !line.includes('--') && !line.includes('..')) {
                const vis = attrMatch[1];
                const name = attrMatch[2];
                const typeInfo = attrMatch[3];
                const defVal = attrMatch[4];
                
                currentContainer.attributes.push({
                    _type: "UMLAttribute",
                    _id: generateId(),
                    _parent: { "$ref": currentContainer._id },
                    name: name,
                    visibility: vis ? visibilityMap[vis] || 'public' : 'public',
                    type: typeInfo ? typeInfo.trim() : "",
                    defaultValue: defVal ? defVal.trim() : ""
                });
                return;
            }
        } else {
            // 4. Relationships (outside containers)
            const relMatch = line.match(relRegex);
            if (relMatch) {
                const el1Name = relMatch[1];
                const mult1 = relMatch[2];
                const linkStr = relMatch[3];
                const mult2 = relMatch[4];
                const el2Name = relMatch[5];
                const relName = relMatch[6];

                // Auto-create entities if they don't exist
                if (!elementsMap[el1Name]) {
                    const newEl = { _type: "UMLClass", _id: generateId(), _parent: { "$ref": model._id }, name: el1Name };
                    model.ownedElements.push(newEl);
                    elementsMap[el1Name] = newEl;
                }
                if (!elementsMap[el2Name]) {
                    const newEl = { _type: "UMLClass", _id: generateId(), _parent: { "$ref": model._id }, name: el2Name };
                    model.ownedElements.push(newEl);
                    elementsMap[el2Name] = newEl;
                }

                const el1 = elementsMap[el1Name];
                const el2 = elementsMap[el2Name];

                let relType = "UMLAssociation";
                let agg1 = "none", agg2 = "none";
                let dir1 = false, dir2 = false;
                let src = el1, tgt = el2;

                if (linkStr.includes("<|--") || linkStr.includes("--|>")) {
                    relType = "UMLGeneralization";
                    if (linkStr.includes("<|--")) { src = el2; tgt = el1; } // tgt is parent
                } else if (linkStr.includes("<|..") || linkStr.includes("..|>")) {
                    relType = "UMLInterfaceRealization";
                    if (linkStr.includes("<|..")) { src = el2; tgt = el1; }
                } else if (linkStr.includes("*--") || linkStr.includes("--*")) {
                    if (linkStr.includes("*--")) agg1 = "composite";
                    if (linkStr.includes("--*")) agg2 = "composite";
                } else if (linkStr.includes("o--") || linkStr.includes("--o")) {
                    if (linkStr.includes("o--")) agg1 = "shared";
                    if (linkStr.includes("--o")) agg2 = "shared";
                } else if (linkStr.includes("-->") || linkStr.includes("<--")) {
                    dir2 = linkStr.includes("-->");
                    dir1 = linkStr.includes("<--");
                } else if (linkStr.includes("..>") || linkStr.includes("<..")) {
                    relType = "UMLDependency";
                    if (linkStr.includes("<..")) { src = el2; tgt = el1; }
                }

                let finalRelName = relName ? relName.trim() : "";
                if (finalRelName) {
                    const rNameLower = finalRelName.toLowerCase();
                    if (rNameLower.includes("<<include>>")) {
                        relType = "UMLInclude";
                        finalRelName = finalRelName.replace(/<<include>>/i, "").trim();
                    } else if (rNameLower.includes("<<extend>>") || rNameLower.includes("<<extends>>")) {
                        relType = "UMLExtend";
                        finalRelName = finalRelName.replace(/<<extends?>>/i, "").trim();
                    }
                }

                const relationship = {
                    _type: relType,
                    _id: generateId(),
                    _parent: { "$ref": src._id },
                    name: finalRelName,
                    source: { "$ref": src._id },
                    target: { "$ref": tgt._id }
                };

                if (relType === "UMLAssociation") {
                    relationship.end1 = {
                        _type: "UMLAssociationEnd",
                        _id: generateId(),
                        _parent: { "$ref": relationship._id },
                        reference: { "$ref": src._id },
                        aggregation: agg1,
                        navigable: dir1,
                        multiplicity: mult1 || ""
                    };
                    relationship.end2 = {
                        _type: "UMLAssociationEnd",
                        _id: generateId(),
                        _parent: { "$ref": relationship._id },
                        reference: { "$ref": tgt._id },
                        aggregation: agg2,
                        navigable: dir2,
                        multiplicity: mult2 || ""
                    };
                }

                // Add to source element
                src.ownedElements = src.ownedElements || [];
                src.ownedElements.push(relationship);
            }
        }
    });

    return project;
}

// UI Interaction
document.addEventListener('DOMContentLoaded', () => {
    const convertBtn = document.getElementById('convert-btn');
    const downloadBtn = document.getElementById('download-btn');
    const inputArea = document.getElementById('puml-input');
    const outputArea = document.getElementById('mdj-output');
    const diagramTypeSelect = document.getElementById('diagram-type');
    
    let currentMDJ = null;

    diagramTypeSelect.addEventListener('change', (e) => {
        if (e.target.value === 'usecase') {
            inputArea.placeholder = "@startuml\nactor User\nusecase \"Login\" as UC1\nUser --> UC1\n@enduml";
        } else {
            inputArea.placeholder = "@startuml\nclass User {\n  + login()\n}\n@enduml";
        }
    });

    convertBtn.addEventListener('click', () => {
        const pumlText = inputArea.value;
        const diagramType = diagramTypeSelect.value;
        if (!pumlText.trim()) return;
        
        // Render PlantUML Preview
        const previewImg = document.getElementById('diagram-preview');
        const previewPlaceholder = document.getElementById('preview-placeholder');
        if (window.plantumlEncoder) {
            try {
                const encoded = plantumlEncoder.encode(pumlText);
                previewImg.src = `https://www.plantuml.com/plantuml/svg/${encoded}`;
                previewImg.style.display = 'block';
                previewPlaceholder.style.display = 'none';
            } catch (e) {
                console.error("Failed to render PlantUML diagram", e);
                previewPlaceholder.textContent = "Error rendering preview";
                previewPlaceholder.style.display = 'block';
                previewImg.style.display = 'none';
            }
        }
        
        try {
            const mdjObject = parsePlantUML(pumlText, diagramType);
            currentMDJ = JSON.stringify(mdjObject, null, 2);
            outputArea.textContent = currentMDJ;
            downloadBtn.disabled = false;
        } catch (e) {
            outputArea.textContent = "Error parsing PlantUML:\n" + e.message;
            downloadBtn.disabled = true;
        }
    });

    downloadBtn.addEventListener('click', () => {
        if (!currentMDJ) return;
        const blob = new Blob([currentMDJ], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = "model.mdj";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    });
});
