import {token} from '../models/api.js';import {openMyProfile} from './clientes.js';
if(!token())location.replace('login.html');else try{await openMyProfile(document.querySelector('#profile'))}catch(err){document.querySelector('#status').textContent=err.message}
