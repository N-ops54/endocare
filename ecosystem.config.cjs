module.exports = {
    apps: [
        {
            name: 'endocare',
            script: 'server/index.js',
            cwd: '/home/node/nandini_projects/endocare',
            env: {
                BASE_PATH: '/endocare'
            },
            autorestart: true,
            max_memory_restart: '500M'
        }
    ]
};
