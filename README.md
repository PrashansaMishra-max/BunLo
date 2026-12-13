Scholera - Mobile Course Dashboard

A phone-first dashboard for CS 240 (Data Structures & Algorithms) built with React Native (Expo) and a small local Node.js + Express server.

It is designed around how professors actually check on a class from their phone: walking between lectures, sitting on a train, or standing in a hallway on spotty Wi-Fi.

Project Layout
server/ - Local fake API with 45 students, 9 graded items, pagination (20 per page), a 5-second student detail delay, simulated network failures, and the "Ask the Class" backend.
mobile/ - Expo React Native (TypeScript) mobile app with Overview, Gradebook, One Student, Ask the Class, and offline caching.