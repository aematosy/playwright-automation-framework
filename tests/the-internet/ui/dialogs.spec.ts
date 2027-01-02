import { test, expect } from '@sites/the-internet/fixtures';
import type { JavaScriptAlertsPage } from '@sites/the-internet/pages/JavaScriptAlertsPage';

type DialogCase = {
  caso: string;
  answer: (alerts: JavaScriptAlertsPage) => Promise<string>;
  message: string;
  result: string;
};

const cases: DialogCase[] = [
  {
    caso: 'aceptar un alert',
    answer: (alerts) => alerts.accept('Click for JS Alert'),
    message: 'I am a JS Alert',
    result: 'You successfully clicked an alert',
  },
  {
    caso: 'aceptar un confirm',
    answer: (alerts) => alerts.accept('Click for JS Confirm'),
    message: 'I am a JS Confirm',
    result: 'You clicked: Ok',
  },
  {
    caso: 'cancelar un confirm',
    answer: (alerts) => alerts.dismiss('Click for JS Confirm'),
    message: 'I am a JS Confirm',
    result: 'You clicked: Cancel',
  },
  {
    caso: 'escribir en un prompt',
    answer: (alerts) => alerts.accept('Click for JS Prompt', 'hola'),
    message: 'I am a JS prompt',
    result: 'You entered: hola',
  },
  {
    caso: 'cancelar un prompt',
    answer: (alerts) => alerts.dismiss('Click for JS Prompt'),
    message: 'I am a JS prompt',
    result: 'You entered: null',
  },
];

test.describe('Dialogos de JavaScript', { tag: '@regression' }, () => {
  for (const { caso, answer, message, result } of cases) {
    test(caso, async ({ javaScriptAlertsPage }) => {
      await javaScriptAlertsPage.open();
      expect(await answer(javaScriptAlertsPage)).toBe(message);
      await javaScriptAlertsPage.expectResult(result);
    });
  }
});
