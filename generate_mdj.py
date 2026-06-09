import json
import random
import string

def generate_id():
    return 'AAAAA' + ''.join(random.choices(string.ascii_uppercase + string.digits, k=8))

participants_data = [
    {"name": "KH", "type": "UMLActor", "text": "Khách Hàng"},
    {"name": "GUI", "type": "UMLBoundary", "text": "Giao Diện Gia Hạn"},
    {"name": "HD", "type": "UMLEntity", "text": "Hợp Đồng"},
    {"name": "HDON", "type": "UMLEntity", "text": "Hóa Đơn"},
    {"name": "PGH", "type": "UMLEntity", "text": "Phiếu Gia Hạn"}
]

messages_data = [
    {"src": "KH", "tgt": "GUI", "msg": "YêuCầuGiaHạn(MãHợpĐồng, ThờiGianGiaHạn)", "sort": "synchCall"},
    {"src": "GUI", "tgt": "HD", "msg": "LấyThôngTin(MãHợpĐồng)", "sort": "synchCall"},
    {"src": "HD", "tgt": "GUI", "msg": "TrảVề(ThờiGianThuêGốc)", "sort": "reply"},
    {"src": "GUI", "tgt": "HDON", "msg": "KiểmTraCôngNợ(MãHợpĐồng)", "sort": "synchCall"},
    {"src": "HDON", "tgt": "GUI", "msg": "TrảVề(TrạngTháiCôngNợ)", "sort": "reply"},
    {"src": "GUI", "tgt": "PGH", "msg": "TạoPhiếuGiaHạn(MãHợpĐồng, ThờiGianGiaHạn)", "sort": "synchCall"},
    {"src": "PGH", "tgt": "PGH", "msg": "LưuDữLiệu()", "sort": "synchCall"},
    {"src": "PGH", "tgt": "GUI", "msg": "TrảVề(ThànhCông)", "sort": "reply"},
    {"src": "GUI", "tgt": "KH", "msg": "HiểnThịThôngBáo(\"Gia hạn văn phòng thành công\")", "sort": "reply"},
    {"src": "GUI", "tgt": "KH", "msg": "HiểnThịThôngBáo(\"Lỗi: Còn nợ tiền phòng hoặc dịch vụ\")", "sort": "reply"},
    {"src": "GUI", "tgt": "KH", "msg": "HiểnThịThôngBáo(\"Lỗi: Thời gian gia hạn vượt quá nửa thời gian thuê gốc\")", "sort": "reply"}
]

project = {
    "_type": "Project",
    "_id": generate_id(),
    "name": "PlantUML_Import",
    "ownedElements": [
        {
            "_type": "UMLModel",
            "_id": generate_id(),
            "name": "SequenceModel",
            "ownedElements": []
        }
    ]
}

model = project["ownedElements"][0]

collaboration = {
    "_type": "UMLCollaboration",
    "_id": generate_id(),
    "_parent": { "$ref": model["_id"] },
    "name": "Collaboration1",
    "ownedElements": []
}
model["ownedElements"].append(collaboration)

interaction = {
    "_type": "UMLInteraction",
    "_id": generate_id(),
    "_parent": { "$ref": collaboration["_id"] },
    "name": "Interaction1",
    "ownedElements": [],
    "participants": [],
    "messages": []
}
collaboration["ownedElements"].append(interaction)

sequence_diagram = {
    "_type": "UMLSequenceDiagram",
    "_id": generate_id(),
    "_parent": { "$ref": interaction["_id"] },
    "name": "Main",
    "ownedViews": []
}
interaction["ownedElements"].append(sequence_diagram)

lifelines = {}
views_map = {}

for idx, p in enumerate(participants_data):
    lifeline_id = generate_id()
    lifeline = {
        "_type": "UMLLifeline",
        "_id": lifeline_id,
        "_parent": { "$ref": interaction["_id"] },
        "name": p["text"]
    }
    interaction["participants"].append(lifeline)
    lifelines[p["name"]] = lifeline
    
    left_x = 100 + idx * 250
    view_id = generate_id()
    comp_id = generate_id()
    line_id = generate_id()
    
    lifeline_view = {
        "_type": "UMLSeqLifelineView",
        "_id": view_id,
        "_parent": { "$ref": sequence_diagram["_id"] },
        "model": { "$ref": lifeline_id },
        "subViews": [
            {
                "_type": "UMLNameCompartmentView",
                "_id": comp_id,
                "_parent": { "$ref": view_id },
                "model": { "$ref": lifeline_id },
                "subViews": [
                    {
                        "_type": "UMLLabelView",
                        "_id": generate_id(),
                        "_parent": { "$ref": comp_id },
                        "text": p["text"],
                        "left": left_x + 5,
                        "top": 105,
                        "width": 140,
                        "height": 13
                    }
                ],
                "left": left_x,
                "top": 100,
                "width": 150,
                "height": 40
            },
            {
                "_type": "UMLLinePartView",
                "_id": line_id,
                "_parent": { "$ref": view_id },
                "model": { "$ref": lifeline_id },
                "left": left_x + 75,
                "top": 140,
                "width": 1,
                "height": 600
            }
        ],
        "left": left_x,
        "top": 100,
        "width": 150,
        "height": 640,
        "nameCompartment": { "$ref": comp_id },
        "linePart": { "$ref": line_id }
    }
    sequence_diagram["ownedViews"].append(lifeline_view)
    views_map[p["name"]] = {"id": view_id, "x": left_x + 75}

for idx, m in enumerate(messages_data):
    msg_id = generate_id()
    src_lifeline = lifelines[m["src"]]
    tgt_lifeline = lifelines[m["tgt"]]
    
    message = {
        "_type": "UMLMessage",
        "_id": msg_id,
        "_parent": { "$ref": interaction["_id"] },
        "name": m["msg"],
        "source": { "$ref": src_lifeline["_id"] },
        "target": { "$ref": tgt_lifeline["_id"] },
        "messageSort": m["sort"]
    }
    interaction["messages"].append(message)
    
    src_view = views_map[m["src"]]
    tgt_view = views_map[m["tgt"]]
    
    message_y = 200 + idx * 40
    msg_view_id = generate_id()
    edge_label_id = generate_id()
    
    msg_view = {
        "_type": "UMLSeqMessageView",
        "_id": msg_view_id,
        "_parent": { "$ref": sequence_diagram["_id"] },
        "model": { "$ref": msg_id },
        "tail": { "$ref": src_view["id"] },
        "head": { "$ref": tgt_view["id"] },
        "points": [
            { "x": src_view["x"], "y": message_y },
            { "x": tgt_view["x"], "y": message_y }
        ],
        "subViews": [
            {
                "_type": "EdgeLabelView",
                "_id": edge_label_id,
                "_parent": { "$ref": msg_view_id },
                "model": { "$ref": msg_id },
                "font": "Arial;13;0",
                "left": min(src_view["x"], tgt_view["x"]) + abs(src_view["x"] - tgt_view["x"]) / 2 - 50,
                "top": message_y - 15,
                "width": 100,
                "height": 13,
                "text": m["msg"],
                "direction": 0
            }
        ],
        "nameLabel": { "$ref": edge_label_id }
    }
    sequence_diagram["ownedViews"].append(msg_view)

with open("PhieuGiaHan.mdj", "w", encoding="utf-8") as f:
    json.dump(project, f, indent=2, ensure_ascii=False)
