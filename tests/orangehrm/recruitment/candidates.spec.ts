import { test, expect } from '@sites/orangehrm/fixtures';
import { expectStatus, parseBody } from '@core/api';
import { candidateSchema, listOf } from '@sites/orangehrm/api/models';

test.describe('Candidatos', { tag: ['@critical', '@regression', '@negative', '@e2e'] }, () => {
  test('rechaza un email invalido, crea el candidato y lo borra', async ({
    newCandidate,
    candidates,
    requestLog,
    addCandidatePage,
    candidateListPage,
  }) => {
    const candidate = newCandidate();
    const fullName = `${candidate.firstName} ${candidate.lastName}`;
    const saved = async () => {
      const response = await candidates.findByKeywords(candidate.keywords);
      return (await parseBody(response, listOf(candidateSchema))).data;
    };
    const sent = () => requestLog.count('POST', '/recruitment/candidates');

    await addCandidatePage.open();
    await addCandidatePage.fillCandidate({ ...candidate, email: 'no-es-email' });
    await addCandidatePage.form.save();
    await addCandidatePage.email.expectError('Expected format: admin@example.com');
    // El error sale al escribir, antes de que Save termine de validar: hay que consultar antes de corregirlo.
    expect(await saved()).toEqual([]);
    expect(sent()).toBe(0);

    await addCandidatePage.email.fill(candidate.email);
    await addCandidatePage.form.save();
    await addCandidatePage.toast.expectMessage('Successfully Saved');
    expect(sent()).toBe(1);

    const [created, ...others] = await saved();
    expect(created).toMatchObject({ firstName: candidate.firstName, lastName: candidate.lastName });
    expect(others).toEqual([]);
    const { table, deleteDialog, toast } = candidateListPage;
    await candidateListPage.open();
    await candidateListPage.searchByKeywords(candidate.keywords);
    await table.expectSummary('(1) Record Found');
    await table.expectRow(fullName);

    await table.delete(fullName);
    await deleteDialog.confirm();
    await toast.expectMessage('Successfully Deleted');
    await table.expectSummary('No Records Found');
    await expectStatus(await candidates.get(created.id), 404);
  });
});
