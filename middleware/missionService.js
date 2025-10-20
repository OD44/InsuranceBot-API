const userDashboardModel = require("../model/userDashboard");
const Mission = require("../model/mission");

async function logMissionCompletion(userId, missionKey, pointsAwarded = 0) {
    const mission = await Mission.findOne({ key: missionKey });
    if (!mission) return;

    const dashboard = await userDashboardModel.findOne({ userId });

    // Check if the mission has already been completed (non-repeatable)
    if (!mission.isRepeatable && dashboard?.completedMissions?.some(m => m.key === missionKey)) {
        return; // Already completed, skip logging
    }

    // Prepare update operators
    const updateOps = {
        $inc: {
            'missionStats.completed': 1,
            'missionStats.totalPointsEarned': pointsAwarded
        }
    };

    if (mission.isRepeatable) {
        // For repeatable missions, update existing count or push new
        const existingMission = dashboard?.completedMissions?.find(m => m.key === missionKey);

        if (existingMission) {
            updateOps.$set = {
                'completedMissions.$[elem].completedAt': new Date()
            };
            updateOps.$inc['completedMissions.$[elem].count'] = 1;
        } else {
            updateOps.$push = {
                completedMissions: {
                    key: missionKey,
                    completedAt: new Date(),
                    count: 1
                }
            };
        }
    } else {
        // Non-repeatable: push once
        updateOps.$push = {
            completedMissions: {
                key: missionKey,
                completedAt: new Date(),
                count: 1
            }
        };
    }

    await userDashboardModel.findOneAndUpdate(
        { userId },
        updateOps,
        {
            upsert: true,
            arrayFilters: mission.isRepeatable ? [{ 'elem.key': missionKey }] : [],
            new: true
        }
    );
}
