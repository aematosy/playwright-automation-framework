#!/usr/bin/env node
// Escribe .env con el secreto DOTENV del job y pide a GitHub que oculte cada valor en los logs.
import fs from 'node:fs';
import dotenv from 'dotenv';

const content = process.env.DOTENV;
if (content) {
  if (fs.existsSync('.env')) {
    console.error('Ya existe .env: no se sobrescribe');
    process.exit(1);
  }
  const values = dotenv.parse(content);
  for (const value of Object.values(values)) {
    for (const line of value.split('\n').filter(Boolean)) console.log(`::add-mask::${line}`);
  }
  fs.writeFileSync('.env', content);
  console.log(`Variables cargadas: ${Object.keys(values).join(', ')}`);
}
