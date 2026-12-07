import {bindLanguage, needsLanguageChoice, promptLanguage} from './language.mjs?v=20261207-stall';
bindLanguage();
const choosingLanguage = needsLanguageChoice() && promptLanguage();
if (!choosingLanguage) document.documentElement.dataset.languageReady = 'true';
