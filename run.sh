#!/bin/bash

# Start backend
cd /Users/varunpatil/Desktop/crdt-editor/backend
node server.js &
BACKEND_PID=$!

# Start frontend
cd /Users/varunpatil/Desktop/crdt-editor/frontend
npm run dev &
FRONTEND_PID=$!

# Wait for both processes
wait $BACKEND_PID $FRONTEND_PID
