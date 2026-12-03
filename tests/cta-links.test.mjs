import {test} from 'node:test';
import assert from 'node:assert/strict';
import {getCtaDestination, destinationStatus} from '../portal-design/cta-links.js';

const applicantRoles = ['Lead Photographer', 'Lead Videographer', 'Associate Photographer', 'Associate Videographer', 'Portrait Photographer'];
// Deliberately synthetic identifier; no applicant names, emails, or real records.
const sampleUploader = 'https://talent-uploader.orionphotogroup.com/uploader?talent_submission_id=a9L000000000000AAA&ref=sf';

test('interview invitations use the exact documented destination for each role', () => {
  for (const role of ['Lead Photographer', 'Lead Videographer']) {
    assert.equal(getCtaDestination('book_interview', {role}), 'https://ambassadorsorionphoto.youcanbook.me/');
    assert.equal(getCtaDestination('record_interview', {role}), null);
  }
  for (const role of ['Associate Photographer', 'Associate Videographer']) {
    assert.equal(getCtaDestination('record_interview', {role}), 'https://app.sparkhire.com/job/22d851de-6ad5-4f53-95f7-241d5333af97');
    assert.equal(getCtaDestination('book_interview', {role}), null);
  }
  assert.equal(getCtaDestination('record_interview', {role: 'Portrait Photographer'}), 'https://app.sparkhire.com/job_assessments/ca9285b0-3d36-42b3-9fcd-6c304c9a2495/links/4ffc0cab-e5eb-4424-8052-2bdc96d0fa2d');
  for (const role of ['No role yet', 'Lead Unknown', 'Portrait', undefined]) {
    assert.equal(getCtaDestination('book_interview', {role}), null);
    assert.equal(getCtaDestination('record_interview', {role}), null);
  }
});

test('portfolio and availability links retain the supplied portal home destination', () => {
  for (const action of ['submit_bio', 'submit_images', 'view_portfolio']) {
    assert.equal(getCtaDestination(action, {role: 'Lead Photographer'}), 'https://talent.orionphotogroup.com/');
    for (const role of applicantRoles.slice(1)) assert.equal(getCtaDestination(action, {role}), null);
  }
  for (const role of applicantRoles) for (const stage of ['paperwork', 'complete']) {
    assert.equal(getCtaDestination('save_availability', {role, stage}), 'https://talent.orionphotogroup.com/');
  }
  assert.equal(getCtaDestination('save_availability', {role: 'No role yet'}), null);
});

test('uploader actions use only the supplied available personal URL without fabricating one', () => {
  for (const action of ['submit_samples', 'submit_media']) {
    const state = Object.freeze({linkAvailable: true, applicationUploaderLink: sampleUploader});
    assert.equal(getCtaDestination(action, state), sampleUploader);
    assert.equal(destinationStatus(action, state).status, 'ready');
    assert.equal(getCtaDestination(action, {...state, linkAvailable: false}), null);
    assert.equal(getCtaDestination(action, {applicationUploaderLink: sampleUploader}), null);
    assert.equal(getCtaDestination(action, {linkAvailable: true}), null);
    assert.equal(getCtaDestination(action, {linkAvailable: true, talent_submission_id: 'a9L000000000000AAA'}), null);
    assert.equal(destinationStatus(action, {linkAvailable: true}).status, 'personalized');
    assert.equal(getCtaDestination(action, {...state, applicationUploaderLink: `  ${sampleUploader}  `}), sampleUploader);
  }
});

test('uploader validation rejects unsafe origins, paths, schemes and ambiguous identifiers', () => {
  const rejected = [
    '', 'not a URL', '//talent-uploader.orionphotogroup.com/uploader?talent_submission_id=sample',
    sampleUploader.replace('https:', 'http:'),
    'javascript:alert(1)', 'data:text/html,sample',
    sampleUploader.replace('talent-uploader.orionphotogroup.com', 'talent-uploader.orionphotogroup.com.example.org'),
    sampleUploader.replace('talent-uploader.orionphotogroup.com', 'example.org'),
    sampleUploader.replace('talent-uploader.orionphotogroup.com', 'sub.talent-uploader.orionphotogroup.com'),
    sampleUploader.replace('https://', 'https://sample:password@'),
    sampleUploader.replace('.com/uploader', '.com:444/uploader'),
    sampleUploader.replace('/uploader?', '/other?'),
    sampleUploader.replace('/uploader?', '/uploader/?'),
    sampleUploader.replace('/uploader?', '/uploader\\?'),
    sampleUploader.replace('talent_submission_id=', 'talent_submission_id=\n'),
    'https://talent-uploader.orionphotogroup.com/uploader?ref=sf',
    'https://talent-uploader.orionphotogroup.com/uploader?talent_submission_id=',
    'https://talent-uploader.orionphotogroup.com/uploader?talent_submission_id=%20%20',
    `${sampleUploader}&talent_submission_id=another`,
    null, 42, {}
  ];
  for (const applicationUploaderLink of rejected) for (const action of ['submit_samples', 'submit_media']) {
    assert.equal(getCtaDestination(action, {linkAvailable: true, applicationUploaderLink}), null);
  }
});

test('missing paperwork and confirmation destinations never fall back to invitation links', () => {
  for (const role of applicantRoles) {
    const state = {role, linkAvailable: true, applicationUploaderLink: sampleUploader};
    for (const action of ['sign_nda', 'sign_rate', 'complete_w9', 'complete_deposit']) {
      assert.equal(getCtaDestination(action, state), null);
      assert.equal(destinationStatus(action, state).status, 'pending');
    }
    assert.equal(getCtaDestination('sign_background', state), null);
    assert.equal(destinationStatus('sign_background', state).status, 'none');
    for (const action of ['view_booking', 'view_submission']) {
      assert.equal(getCtaDestination(action, state), null);
      assert.equal(destinationStatus(action, state).status, 'unspecified');
    }
  }
  assert.equal(getCtaDestination('unknown_action', null), null);
  assert.equal(getCtaDestination(undefined), null);
});

test('resolving a destination does not mutate progress or expose personal URL data in status text', () => {
  const state = {role: 'Lead Photographer', stage: 'review', scenario: 'changes', samples: 'changes', linkAvailable: true, applicationUploaderLink: sampleUploader};
  const original = structuredClone(state);
  getCtaDestination('submit_samples', state);
  const status = destinationStatus('submit_samples', state);
  assert.deepEqual(state, original);
  assert.deepEqual(Object.keys(status).sort(), ['reason', 'status']);
  assert.equal(JSON.stringify(status).includes('a9L000000000000AAA'), false);
});

