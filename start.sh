#!/bin/bash
cd /var/www/qunvert
export $(grep -v '^#' .env.local | xargs)
npm start
