import os
import re

if not os.path.exists('staruml-plantuml-importer/menus'):
    os.makedirs('staruml-plantuml-importer/menus')
if not os.path.exists('staruml-plantuml-importer/keymaps'):
    os.makedirs('staruml-plantuml-importer/keymaps')

with open('staruml-plantuml-importer/menus/menu.json', 'w') as f:
    f.write('''{
  "menu": [
    {
      "id": "tools",
      "submenu": [
        {
          "label": "Import PlantUML / Mermaid...",
          "command": "plantuml:import"
        }
      ]
    }
  ]
}''')

with open('staruml-plantuml-importer/keymaps/keymap.json', 'w') as f:
    f.write('''{
  "ctrl-alt-p": "plantuml:import"
}''')

print("Sync complete")
