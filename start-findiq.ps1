$root = "C:\Users\Tharun\OneDrive\Desktop\Prompt Wars"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\backend'; npm exec nodemon server.js"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; npm run dev"
