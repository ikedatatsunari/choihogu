/* global __dirname */
// ショートカット・Siri・アクションボタン用の App Intents（Swift）を本体アプリに入れる
const fs = require('fs');
const path = require('path');
const { withXcodeProject, IOSConfig } = require('expo/config-plugins');

const FILE = 'ChoihoguIntents.swift';

module.exports = function withAppIntents(config) {
  return withXcodeProject(config, (cfg) => {
    const project = cfg.modResults;
    const root = cfg.modRequest.platformProjectRoot;
    const name = IOSConfig.XcodeUtils.getProjectName(cfg.modRequest.projectRoot);
    const dest = path.join(root, name, FILE);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.join(__dirname, FILE), dest);
    const rel = `${name}/${FILE}`;
    if (!project.hasFile(rel)) {
      IOSConfig.XcodeUtils.addBuildSourceFileToGroup({
        filepath: rel,
        groupName: name,
        project,
        targetUuid: IOSConfig.XcodeUtils.getApplicationNativeTarget({ project, projectName: name }).uuid,
      });
    }
    return cfg;
  });
};
