function generateId() {
    return 'AAAAA' + Math.random().toString(36).substring(2, 10).toUpperCase();
}

function parsePlantUML(puml, diagramType = 'class') {
    if (diagramType === 'activity') {
        return parseActivityDiagram(puml);
    }
    if (diagramType === 'sequence') {
        return parseSequenceDiagram(puml);
    }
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
    let currentSubject = null;
    const elementsMap = {}; // name -> id
    
    // Regex patterns
    const entityRegex = /^(abstract\s+class|class|interface|enum|actor|usecase)\s+"?([^"{]+)"?(?:\s+as\s+([a-zA-Z0-9_]+))?\s*\{?/;
    const subjectRegex = /^(?:rectangle|package|system|frame|node|folder|database)\s+"?([^"{]+)"?(?:\s+as\s+([a-zA-Z0-9_]+))?\s*\{?/;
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
            
            const parent = model;
            
            currentContainer = {
                _type: mdjType,
                _id: generateId(),
                _parent: { "$ref": parent._id },
                name: name,
                attributes: [],
                operations: []
            };
            
            if (typeStr === 'abstract class') {
                currentContainer.isAbstract = true;
            }
            
            parent.ownedElements = parent.ownedElements || [];
            parent.ownedElements.push(currentContainer);
            elementsMap[alias] = currentContainer;
            elementsMap[name] = currentContainer;
            
            if (!line.includes('{')) {
                currentContainer = null;
            }
            return;
        }

        // 1.5 Match Use Case Subject
        const subjectMatch = line.match(subjectRegex);
        if (subjectMatch) {
            const name = subjectMatch[1].trim();
            const alias = subjectMatch[2] ? subjectMatch[2].trim() : name;
            
            currentSubject = {
                _type: "UMLUseCaseSubject",
                _id: generateId(),
                _parent: { "$ref": model._id },
                name: name,
                ownedElements: []
            };
            
            model.ownedElements.push(currentSubject);
            elementsMap[alias] = currentSubject;
            elementsMap[name] = currentSubject;
            
            if (!line.includes('{')) {
                currentSubject = null;
            }
            return;
        }

        // 2. Close bracket
        if (line === '}') {
            if (currentContainer) {
                currentContainer = null;
            } else if (currentSubject) {
                currentSubject = null;
            }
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

function parseActivityDiagram(puml) {
    const lines = puml.split('\n');
    const project = {
        _type: "Project",
        _id: generateId(),
        name: "PlantUML_Import",
        ownedElements: [
            {
                _type: "UMLModel",
                _id: generateId(),
                _parent: { "$ref": null },
                name: "ActivityModel",
                ownedElements: []
            }
        ]
    };
    
    const model = project.ownedElements[0];
    model._parent = { "$ref": project._id };
    
    const activity = {
        _type: "UMLActivity",
        _id: generateId(),
        _parent: { "$ref": model._id },
        name: "Activity1",
        nodes: [],
        edges: [],
        ownedElements: []
    };
    model.ownedElements.push(activity);

    const activityDiagram = {
        _type: "UMLActivityDiagram",
        _id: generateId(),
        _parent: { "$ref": activity._id },
        name: "Main",
        ownedViews: []
    };
    activity.ownedElements.push(activityDiagram);

    let lastNodes = [];
    let currentPartition = null;
    const partitionsMap = {};
    
    function addNode(nodeType, name = "") {
        const node = {
            _type: nodeType,
            _id: generateId(),
            _parent: { "$ref": activity._id },
            name: name
        };
        activity.nodes.push(node);
        
        if (currentPartition) {
            currentPartition.nodes.push({ "$ref": node._id });
        }
        
        lastNodes.forEach(lastNode => {
            if (lastNode) {
                const edge = {
                    _type: "UMLControlFlow",
                    _id: generateId(),
                    _parent: { "$ref": activity._id },
                    source: { "$ref": lastNode._id },
                    target: { "$ref": node._id }
                };
                activity.edges.push(edge);
            }
        });
        
        lastNodes = [node];
        return node;
    }

    let isMultilineAction = false;
    let currentActionText = "";
    const stack = [];
    const nodesMap = {};

    function getOrCreateOldNode(name) {
        if (!nodesMap[name]) {
            nodesMap[name] = {
                _type: "UMLAction",
                _id: generateId(),
                _parent: { "$ref": activity._id },
                name: name
            };
            activity.nodes.push(nodesMap[name]);
        }
        return nodesMap[name];
    }

    lines.forEach(line => {
        let rawLine = line;
        line = line.trim();
        if (!line || line.startsWith('@') || line.startsWith("'") || line.startsWith("skinparam")) return;

        // Old Syntax
        const oldRelMatch = line.match(/^("?[^"]+"?|\(\*\))\s*(?:-[->]+|<-[-]+)\s*("?[^"]+"?|\(\*\))/);
        if (oldRelMatch) {
            let srcName = oldRelMatch[1].replace(/"/g, '');
            let tgtName = oldRelMatch[2].replace(/"/g, '');
            
            let srcNode = null;
            let tgtNode = null;

            if (srcName === '(*)') {
                srcNode = { _type: "UMLInitialNode", _id: generateId(), _parent: { "$ref": activity._id }, name: "" };
                activity.nodes.push(srcNode);
            } else {
                srcNode = getOrCreateOldNode(srcName);
            }

            if (tgtName === '(*)') {
                tgtNode = { _type: "UMLActivityFinalNode", _id: generateId(), _parent: { "$ref": activity._id }, name: "" };
                activity.nodes.push(tgtNode);
            } else {
                tgtNode = getOrCreateOldNode(tgtName);
            }

            const edge = {
                _type: "UMLControlFlow",
                _id: generateId(),
                _parent: { "$ref": activity._id },
                source: { "$ref": srcNode._id },
                target: { "$ref": tgtNode._id }
            };
            activity.edges.push(edge);
            return;
        }

        // New Syntax
        if (isMultilineAction) {
            currentActionText += "\n" + rawLine;
            if (line.endsWith(';')) {
                isMultilineAction = false;
                addNode("UMLAction", currentActionText.substring(0, currentActionText.length - 1).trim());
            }
            return;
        }

        if (line.startsWith('|') && line.endsWith('|')) {
            const laneName = line.substring(1, line.length - 1).trim();
            if (!partitionsMap[laneName]) {
                const partition = {
                    _type: "UMLActivityPartition",
                    _id: generateId(),
                    _parent: { "$ref": activity._id },
                    name: laneName,
                    nodes: []
                };
                activity.groups = activity.groups || [];
                activity.groups.push(partition);
                partitionsMap[laneName] = partition;
            }
            currentPartition = partitionsMap[laneName];
            return;
        }

        if (line === 'start') {
            addNode("UMLInitialNode", "");
        } else if (line === 'stop' || line === 'end') {
            addNode("UMLActivityFinalNode", "");
            lastNodes = [];
        } else if (line.startsWith(':')) {
            if (line.endsWith(';')) {
                const actionName = line.substring(1, line.length - 1).trim();
                addNode("UMLAction", actionName);
            } else {
                isMultilineAction = true;
                currentActionText = line.substring(1);
            }
        } else if (line.startsWith('if') && line.includes('(')) {
            const match = line.match(/if\s*\((.*?)\)/);
            const condition = match ? match[1] : "";
            const decisionNode = addNode("UMLDecisionNode", condition);
            stack.push({ type: 'if', decisionNode: decisionNode, endNodes: [] });
            lastNodes = [decisionNode];
        } else if (line.startsWith('else')) {
            if (stack.length > 0 && stack[stack.length - 1].type === 'if') {
                const currentIf = stack[stack.length - 1];
                currentIf.endNodes.push(...lastNodes);
                lastNodes = [currentIf.decisionNode];
            }
        } else if (line.startsWith('endif')) {
            if (stack.length > 0 && stack[stack.length - 1].type === 'if') {
                const currentIf = stack.pop();
                currentIf.endNodes.push(...lastNodes);
                
                const mergeNode = {
                    _type: "UMLMergeNode",
                    _id: generateId(),
                    _parent: { "$ref": activity._id },
                    name: ""
                };
                activity.nodes.push(mergeNode);
                
                currentIf.endNodes.forEach(n => {
                    if (n) {
                        const edge = {
                            _type: "UMLControlFlow",
                            _id: generateId(),
                            _parent: { "$ref": activity._id },
                            source: { "$ref": n._id },
                            target: { "$ref": mergeNode._id }
                        };
                        activity.edges.push(edge);
                    }
                });
                lastNodes = [mergeNode];
            }
        } else if (line === 'repeat') {
            const mergeNode = addNode("UMLMergeNode", "");
            stack.push({ type: 'repeat', mergeNode: mergeNode });
            lastNodes = [mergeNode];
        } else if (line.startsWith('repeat while') || line.startsWith('repeatwhile')) {
            if (stack.length > 0 && stack[stack.length - 1].type === 'repeat') {
                const currentRepeat = stack.pop();
                
                const match = line.match(/repeat\s*while\s*\((.*?)\)/);
                const condition = match ? match[1] : "";
                
                const decisionNode = addNode("UMLDecisionNode", condition);
                
                const loopEdge = {
                    _type: "UMLControlFlow",
                    _id: generateId(),
                    _parent: { "$ref": activity._id },
                    source: { "$ref": decisionNode._id },
                    target: { "$ref": currentRepeat.mergeNode._id }
                };
                activity.edges.push(loopEdge);
                
                lastNodes = [decisionNode];
            }
        } else if (line.startsWith('while') && line.includes('(')) {
            const match = line.match(/while\s*\((.*?)\)/);
            const condition = match ? match[1] : "";
            
            const mergeNode = addNode("UMLMergeNode", "");
            const decisionNode = {
                _type: "UMLDecisionNode",
                _id: generateId(),
                _parent: { "$ref": activity._id },
                name: condition
            };
            activity.nodes.push(decisionNode);
            
            const edge = {
                _type: "UMLControlFlow",
                _id: generateId(),
                _parent: { "$ref": activity._id },
                source: { "$ref": mergeNode._id },
                target: { "$ref": decisionNode._id }
            };
            activity.edges.push(edge);

            stack.push({ type: 'while', mergeNode: mergeNode, decisionNode: decisionNode });
            lastNodes = [decisionNode];
        } else if (line === 'endwhile' || line === 'end while') {
            if (stack.length > 0 && stack[stack.length - 1].type === 'while') {
                const currentWhile = stack.pop();
                
                lastNodes.forEach(lastNode => {
                    if (lastNode) {
                        const edge = {
                            _type: "UMLControlFlow",
                            _id: generateId(),
                            _parent: { "$ref": activity._id },
                            source: { "$ref": lastNode._id },
                            target: { "$ref": currentWhile.mergeNode._id }
                        };
                        activity.edges.push(edge);
                    }
                });
                
                lastNodes = [currentWhile.decisionNode];
            }
        } else if (line.startsWith('fork')) {
            if (line.startsWith('fork again')) {
                if (stack.length > 0 && stack[stack.length - 1].type === 'fork') {
                    const currentFork = stack[stack.length - 1];
                    currentFork.endNodes.push(...lastNodes);
                    lastNodes = [currentFork.forkNode];
                }
            } else {
                const forkNode = addNode("UMLForkNode", "");
                stack.push({ type: 'fork', forkNode: forkNode, endNodes: [] });
                lastNodes = [forkNode];
            }
        } else if (line.startsWith('end fork') || line.startsWith('endfork')) {
            if (stack.length > 0 && stack[stack.length - 1].type === 'fork') {
                const currentFork = stack.pop();
                currentFork.endNodes.push(...lastNodes);
                
                const joinNode = {
                    _type: "UMLJoinNode",
                    _id: generateId(),
                    _parent: { "$ref": activity._id },
                    name: ""
                };
                activity.nodes.push(joinNode);
                
                currentFork.endNodes.forEach(n => {
                    if (n) {
                        const edge = {
                            _type: "UMLControlFlow",
                            _id: generateId(),
                            _parent: { "$ref": activity._id },
                            source: { "$ref": n._id },
                            target: { "$ref": joinNode._id }
                        };
                        activity.edges.push(edge);
                    }
                });
                lastNodes = [joinNode];
            }
        }
    });

    // Post-processing to add meaningful names to control nodes
    const nodeById = {};
    activity.nodes.forEach(n => nodeById[n._id] = n);

    const getShortName = (n) => {
        if (n._type === "UMLAction") return n.name || "Action";
        if (n._type === "UMLInitialNode") return "Start";
        if (n._type === "UMLActivityFinalNode") return "End";
        return n._type.replace('UML', '').replace('Node', '');
    };

    activity.nodes.forEach(node => {
        if (["UMLDecisionNode", "UMLMergeNode", "UMLForkNode", "UMLJoinNode"].includes(node._type)) {
            const incoming = activity.edges.filter(e => e.target["$ref"] === node._id);
            const outgoing = activity.edges.filter(e => e.source["$ref"] === node._id);
            
            const getNames = (edges, isSource) => {
                return edges.map(e => {
                    const nId = isSource ? e.source["$ref"] : e.target["$ref"];
                    const n = nodeById[nId];
                    return n ? getShortName(n) : "";
                }).filter(name => name).join(' + ');
            };
            
            const inNames = getNames(incoming, true);
            const outNames = getNames(outgoing, false);
            
            const typeStr = node._type.replace('UML', '').replace('Node', '');
            
            let newName = `${typeStr}`;
            if (inNames) newName += ` ${inNames}`;
            if (outNames) newName += ` -> ${outNames}`;
            
            node.name = newName;
        }
    });

    return project;
}

function parseSequenceDiagram(puml) {
    const lines = puml.split('\n');
    const project = {
        _type: "Project",
        _id: generateId(),
        name: "PlantUML_Import",
        ownedElements: [
            {
                _type: "UMLModel",
                _id: generateId(),
                _parent: { "$ref": null },
                name: "SequenceModel",
                ownedElements: []
            }
        ]
    };
    
    const model = project.ownedElements[0];
    model._parent = { "$ref": project._id };
    
    const collaboration = {
        _type: "UMLCollaboration",
        _id: generateId(),
        _parent: { "$ref": model._id },
        name: "Collaboration1",
        ownedElements: []
    };
    model.ownedElements.push(collaboration);

    const interaction = {
        _type: "UMLInteraction",
        _id: generateId(),
        _parent: { "$ref": collaboration._id },
        name: "Interaction1",
        ownedElements: [],
        participants: [],
        messages: []
    };
    collaboration.ownedElements.push(interaction);

    const sequenceDiagram = {
        _type: "UMLSequenceDiagram",
        _id: generateId(),
        _parent: { "$ref": interaction._id },
        name: "Main",
        ownedViews: []
    };
    interaction.ownedElements.push(sequenceDiagram);

    const participantsMap = {};

    function getOrCreateParticipant(name) {
        if (!participantsMap[name]) {
            const lifeline = {
                _type: "UMLLifeline",
                _id: generateId(),
                _parent: { "$ref": interaction._id },
                name: name
            };
            interaction.participants.push(lifeline);
            participantsMap[name] = lifeline;
        }
        return participantsMap[name];
    }

    lines.forEach(line => {
        line = line.trim();
        if (!line || line.startsWith('@') || line.startsWith("'") || line.startsWith("skinparam")) return;

        const partMatch = line.match(/^(actor|participant|boundary|control|entity|database|collections)\s+"?([^"{]+)"?(?:\s+as\s+([a-zA-Z0-9_]+))?/);
        if (partMatch) {
            const name = partMatch[2].trim();
            const alias = partMatch[3] ? partMatch[3].trim() : name;
            const lifeline = getOrCreateParticipant(name);
            if (alias !== name) {
                participantsMap[alias] = lifeline;
            }
            return;
        }

        const msgMatch = line.match(/^("?[^"]+"?|[a-zA-Z0-9_]+)\s*(->>|->|-->>|-->|<-|<<-|<--|<<--)\s*("?[^"]+"?|[a-zA-Z0-9_]+)(?:\s*:\s*(.*))?$/);
        if (msgMatch) {
            let srcName = msgMatch[1].replace(/"/g, '');
            let arrow = msgMatch[2];
            let tgtName = msgMatch[3].replace(/"/g, '');
            let msgText = msgMatch[4] ? msgMatch[4].trim() : "";

            let srcLifeline = getOrCreateParticipant(srcName);
            let tgtLifeline = getOrCreateParticipant(tgtName);
            
            if (arrow.includes('<')) {
                const temp = srcLifeline;
                srcLifeline = tgtLifeline;
                tgtLifeline = temp;
                
                if (arrow === '<-') arrow = '->';
                else if (arrow === '<--') arrow = '-->';
                else if (arrow === '<<-') arrow = '->>';
                else if (arrow === '<<--') arrow = '-->>';
            }

            let messageSort = "synchCall";
            if (arrow === '-->' || arrow === '-->>') {
                messageSort = "reply";
            } else if (arrow === '->>') {
                messageSort = "asynchCall";
            }

            const message = {
                _type: "UMLMessage",
                _id: generateId(),
                _parent: { "$ref": interaction._id },
                name: msgText,
                source: { "$ref": srcLifeline._id },
                target: { "$ref": tgtLifeline._id },
                messageSort: messageSort
            };
            
            interaction.messages.push(message);
        }
    });

    // Create Views for Sequence Diagram so they display automatically without dragging
    const lifelineViewsMap = {};
    interaction.participants.forEach((lifeline, index) => {
        const leftX = 100 + index * 250;
        const lifelineViewId = generateId();
        const compId = generateId();
        const lineId = generateId();
        
        const lifelineView = {
            _type: "UMLSeqLifelineView",
            _id: lifelineViewId,
            _parent: { "$ref": sequenceDiagram._id },
            model: { "$ref": lifeline._id },
            subViews: [
                {
                    _type: "UMLNameCompartmentView",
                    _id: compId,
                    _parent: { "$ref": lifelineViewId },
                    model: { "$ref": lifeline._id },
                    subViews: [
                        {
                            _type: "UMLLabelView",
                            _id: generateId(),
                            _parent: { "$ref": compId },
                            text: lifeline.name,
                            left: leftX + 5,
                            top: 105,
                            width: 140,
                            height: 13
                        }
                    ],
                    left: leftX,
                    top: 100,
                    width: 150,
                    height: 40
                },
                {
                    _type: "UMLLinePartView",
                    _id: lineId,
                    _parent: { "$ref": lifelineViewId },
                    model: { "$ref": lifeline._id },
                    left: leftX + 75,
                    top: 140,
                    width: 1,
                    height: 600
                }
            ],
            left: leftX,
            top: 100,
            width: 150,
            height: 640,
            nameCompartment: { "$ref": compId },
            linePart: { "$ref": lineId }
        };
        
        sequenceDiagram.ownedViews.push(lifelineView);
        lifelineViewsMap[lifeline._id] = {
            id: lifelineViewId,
            x: leftX + 75 // center coordinate
        };
    });

    interaction.messages.forEach((message, index) => {
        const tailLifelineId = message.source["$ref"];
        const headLifelineId = message.target["$ref"];
        
        const tailLifelineView = lifelineViewsMap[tailLifelineId];
        const headLifelineView = lifelineViewsMap[headLifelineId];
        
        if (tailLifelineView && headLifelineView) {
            const messageY = 200 + index * 40;
            const messageViewId = generateId();
            const edgeLabelId = generateId();
            const messageView = {
                _type: "UMLSeqMessageView",
                _id: messageViewId,
                _parent: { "$ref": sequenceDiagram._id },
                model: { "$ref": message._id },
                tail: { "$ref": tailLifelineView.id },
                head: { "$ref": headLifelineView.id },
                points: (tailLifelineView.id === headLifelineView.id) ? `${tailLifelineView.x}:${messageY};${tailLifelineView.x + 40}:${messageY};${tailLifelineView.x + 40}:${messageY + 20};${tailLifelineView.x}:${messageY + 20}` : `${tailLifelineView.x}:${messageY};${headLifelineView.x}:${messageY}`,
                subViews: [
                    {
                        _type: "EdgeLabelView",
                        _id: edgeLabelId,
                        _parent: { "$ref": messageViewId },
                        model: { "$ref": message._id },
                        font: "Arial;13;0",
                        left: Math.min(tailLifelineView.x, headLifelineView.x) + Math.abs(tailLifelineView.x - headLifelineView.x) / 2 - 50,
                        top: messageY - 15,
                        width: 100,
                        height: 13,
                        text: message.name,
                        direction: 0
                    }
                ],
                nameLabel: { "$ref": edgeLabelId }
            };
            sequenceDiagram.ownedViews.push(messageView);
        }
    });

    return project;
}


function parseMermaidSequenceDiagram(mermaidText) {
    const lines = mermaidText.split('\n');
    const project = {
        _type: "Project",
        _id: generateId(),
        name: "Mermaid_Import",
        ownedElements: [
            {
                _type: "UMLModel",
                _id: generateId(),
                _parent: { "$ref": null },
                name: "SequenceModel",
                ownedElements: []
            }
        ]
    };
    
    const model = project.ownedElements[0];
    model._parent = { "$ref": project._id };
    
    const collaboration = {
        _type: "UMLCollaboration",
        _id: generateId(),
        _parent: { "$ref": model._id },
        name: "Collaboration1",
        ownedElements: []
    };
    model.ownedElements.push(collaboration);

    const interaction = {
        _type: "UMLInteraction",
        _id: generateId(),
        _parent: { "$ref": collaboration._id },
        name: "Interaction1",
        ownedElements: [],
        participants: [],
        messages: []
    };
    collaboration.ownedElements.push(interaction);

    const sequenceDiagram = {
        _type: "UMLSequenceDiagram",
        _id: generateId(),
        _parent: { "$ref": interaction._id },
        name: "Main",
        ownedViews: []
    };
    interaction.ownedElements.push(sequenceDiagram);

    const participantsMap = {};

    function getOrCreateParticipant(name) {
        if (!participantsMap[name]) {
            const lifeline = {
                _type: "UMLLifeline",
                _id: generateId(),
                _parent: { "$ref": interaction._id },
                name: name
            };
            interaction.participants.push(lifeline);
            participantsMap[name] = lifeline;
        }
        return participantsMap[name];
    }

    lines.forEach(line => {
        line = line.trim();
        if (!line || line.startsWith('%') || line.toLowerCase().startsWith('sequenceDiagram')) return;

        // Xử lý khai báo participant/actor: 
        // participant A
        // participant A as Alice
        // actor B as Bob
        const partMatch = line.match(/^(actor|participant)\s+([^a-zA-Z0-9_]*[a-zA-Z0-9_]+)(?:\s+as\s+(.+))?/);
        if (partMatch) {
            const name = partMatch[2].trim();
            const textDisplay = partMatch[3] ? partMatch[3].trim() : name;
            const lifeline = getOrCreateParticipant(name);
            // Cập nhật tên hiển thị nếu có "as"
            lifeline.name = textDisplay;
            return;
        }

        // Xử lý tin nhắn (Message):
        // A->B: Text
        // A->>B: Text
        // A-->B: Text
        // A-->>B: Text
        const msgMatch = line.match(/^([^-\s]+)\s*(->>|->|-->>|-->|-x|--x)\s*([^:\s]+)(?:\s*:\s*(.*))?$/);
        if (msgMatch) {
            let srcName = msgMatch[1].trim().replace(/^[+-]/, '');
            let arrow = msgMatch[2];
            let tgtName = msgMatch[3].trim().replace(/^[+-]/, '');
            let msgText = msgMatch[4] ? msgMatch[4].trim() : "";

            let srcLifeline = getOrCreateParticipant(srcName);
            let tgtLifeline = getOrCreateParticipant(tgtName);

            let messageSort = "synchCall";
            if (arrow === '-->' || arrow === '-->>') {
                messageSort = "reply";
            } else if (arrow === '->>' || arrow === '-x' || arrow === '--x') {
                messageSort = "asynchCall";
            }

            const message = {
                _type: "UMLMessage",
                _id: generateId(),
                _parent: { "$ref": interaction._id },
                name: msgText,
                source: { "$ref": srcLifeline._id },
                target: { "$ref": tgtLifeline._id },
                messageSort: messageSort
            };
            
            interaction.messages.push(message);
        }
    });

    // Tạo Views để vẽ sơ đồ tự động hiển thị không cần kéo thả
    const lifelineViewsMap = {};
    interaction.participants.forEach((lifeline, index) => {
        const leftX = 100 + index * 250;
        const lifelineViewId = generateId();
        const compId = generateId();
        const lineId = generateId();
        
        const lifelineView = {
            _type: "UMLSeqLifelineView",
            _id: lifelineViewId,
            _parent: { "$ref": sequenceDiagram._id },
            model: { "$ref": lifeline._id },
            subViews: [
                {
                    _type: "UMLNameCompartmentView",
                    _id: compId,
                    _parent: { "$ref": lifelineViewId },
                    model: { "$ref": lifeline._id },
                    subViews: [
                        {
                            _type: "UMLLabelView",
                            _id: generateId(),
                            _parent: { "$ref": compId },
                            text: lifeline.name,
                            left: leftX + 5,
                            top: 105,
                            width: 140,
                            height: 13
                        }
                    ],
                    left: leftX,
                    top: 100,
                    width: 150,
                    height: 40
                },
                {
                    _type: "UMLLinePartView",
                    _id: lineId,
                    _parent: { "$ref": lifelineViewId },
                    model: { "$ref": lifeline._id },
                    left: leftX + 75,
                    top: 140,
                    width: 1,
                    height: 600
                }
            ],
            left: leftX,
            top: 100,
            width: 150,
            height: 640,
            nameCompartment: { "$ref": compId },
            linePart: { "$ref": lineId }
        };
        
        sequenceDiagram.ownedViews.push(lifelineView);
        lifelineViewsMap[lifeline._id] = {
            id: lifelineViewId,
            x: leftX + 75 // Tọa độ trung tâm để nối mũi tên
        };
    });

    interaction.messages.forEach((message, index) => {
        const tailLifelineId = message.source["$ref"];
        const headLifelineId = message.target["$ref"];
        
        const tailLifelineView = lifelineViewsMap[tailLifelineId];
        const headLifelineView = lifelineViewsMap[headLifelineId];
        
        if (tailLifelineView && headLifelineView) {
            const messageY = 200 + index * 40;
            const messageViewId = generateId();
            const edgeLabelId = generateId();
            const messageView = {
                _type: "UMLSeqMessageView",
                _id: messageViewId,
                _parent: { "$ref": sequenceDiagram._id },
                model: { "$ref": message._id },
                tail: { "$ref": tailLifelineView.id },
                head: { "$ref": headLifelineView.id },
                points: (tailLifelineView.id === headLifelineView.id) ? `${tailLifelineView.x}:${messageY};${tailLifelineView.x + 40}:${messageY};${tailLifelineView.x + 40}:${messageY + 20};${tailLifelineView.x}:${messageY + 20}` : `${tailLifelineView.x}:${messageY};${headLifelineView.x}:${messageY}`,
                subViews: [
                    {
                        _type: "EdgeLabelView",
                        _id: edgeLabelId,
                        _parent: { "$ref": messageViewId },
                        model: { "$ref": message._id },
                        font: "Arial;13;0",
                        left: Math.min(tailLifelineView.x, headLifelineView.x) + Math.abs(tailLifelineView.x - headLifelineView.x) / 2 - 50,
                        top: messageY - 15,
                        width: 100,
                        height: 13,
                        text: message.name,
                        direction: 0
                    }
                ],
                nameLabel: { "$ref": edgeLabelId }
            };
            sequenceDiagram.ownedViews.push(messageView);
        }
    });

    return project;
}

// Hàm để bạn gọi thử: 
// const starUMLObject = parseMermaidSequenceDiagram("sequenceDiagram\nactor KH\nKH->>Hệ thống: Đăng nhập");
// console.log(JSON.stringify(starUMLObject));

exports.parsePlantUML = parsePlantUML;
exports.parseMermaidSequenceDiagram = parseMermaidSequenceDiagram;
