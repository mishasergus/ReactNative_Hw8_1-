import MainScreen from '../screens/MainScreen';
import { SQLiteProvider } from 'expo-sqlite';
import { useEffect } from 'react';

import * as SQLite from 'expo-sqlite';


async function migrateDbIfNeeded(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS GENRES  (
      ID INTEGER PRIMARY KEY AUTOINCREMENT,
      NAME TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS BOOKS  (
      ID INTEGER PRIMARY KEY AUTOINCREMENT,
      TITLE TEXT NOT NULL,
      AUTHOR TEXT NOT NULL,
      IS_READ INTEGER NOT NULL DEFAULT 0 CHECK (IS_READ IN (0, 1)),
      GENRE_ID INTEGER NOT NULL,
      FOREIGN KEY (GENRE_ID) REFERENCES GENRES(ID) ON DELETE CASCADE
    );
  `);
}



export default function Router() {

  return (
    <SQLiteProvider databaseName="library.db" onInit={migrateDbIfNeeded}>
      <MainScreen />
    </SQLiteProvider>
  );
}