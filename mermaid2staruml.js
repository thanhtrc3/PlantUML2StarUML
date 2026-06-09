function generateId() {
    return 'AAAAA' + Math.random().toString(36).substring(2, 10).toUpperCase();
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
            id: lifelineViewId, lineId: lineId, x: leftX + 75 // Tọa độ trung tâm để nối mũi tên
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
                tail: { "$ref": tailLifelineView.lineId },
                head: { "$ref": headLifelineView.lineId },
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


