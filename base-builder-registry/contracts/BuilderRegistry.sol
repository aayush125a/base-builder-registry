// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title BuilderRegistry
 * @author BaseBuilder
 * @notice A decentralized registry for builders on Base.
 *         Builders register projects, earn reputation, and endorse each other.
 *         Think of it as an onchain GitHub profile — but permissionless.
 * @dev Deployed on Base (chain ID 8453)
 */
contract BuilderRegistry {

    // ─────────────────────────────────────────────
    //  Structs
    // ─────────────────────────────────────────────

    struct Builder {
        string  handle;           // e.g. "vitalik.eth" or "0xalice"
        string  bio;
        uint256 reputation;       // increases via endorsements & project milestones
        uint256 registeredAt;
        bool    exists;
    }

    struct Project {
        uint256 id;
        address owner;
        string  name;
        string  description;
        string  repoUrl;          // GitHub / any public URL
        string  deployedUrl;      // live URL or contract address
        uint256 stars;            // onchain stars from other builders
        uint256 createdAt;
        bool    exists;
    }

    // ─────────────────────────────────────────────
    //  State
    // ─────────────────────────────────────────────

    mapping(address => Builder)             public builders;
    mapping(uint256 => Project)             public projects;
    mapping(address => uint256[])           public builderProjects;      // builder → project IDs
    mapping(uint256 => mapping(address => bool)) public hasStarred;      // projectId → builder → starred
    mapping(address => mapping(address => bool)) public hasEndorsed;     // endorser → endorsed

    uint256 public projectCount;
    uint256 public builderCount;

    // ─────────────────────────────────────────────
    //  Events
    // ─────────────────────────────────────────────

    event BuilderRegistered(address indexed builder, string handle, uint256 timestamp);
    event ProjectCreated(uint256 indexed projectId, address indexed owner, string name);
    event ProjectStarred(uint256 indexed projectId, address indexed by);
    event BuilderEndorsed(address indexed endorser, address indexed endorsed, uint256 newReputation);
    event MilestoneReached(address indexed builder, uint256 reputation, string milestone);

    // ─────────────────────────────────────────────
    //  Errors
    // ─────────────────────────────────────────────

    error AlreadyRegistered();
    error NotRegistered();
    error ProjectNotFound();
    error AlreadyStarred();
    error AlreadyEndorsed();
    error CannotEndorseSelf();
    error CannotStarOwnProject();
    error HandleTooLong();
    error EmptyHandle();

    // ─────────────────────────────────────────────
    //  Reputation milestones (thresholds → labels)
    // ─────────────────────────────────────────────

    uint256 constant REP_APPRENTICE  = 10;
    uint256 constant REP_BUILDER     = 50;
    uint256 constant REP_ARCHITECT   = 150;
    uint256 constant REP_LEGEND      = 500;

    // ─────────────────────────────────────────────
    //  Registration
    // ─────────────────────────────────────────────

    /**
     * @notice Register yourself as a builder on Base.
     * @param _handle  Your public handle (max 32 chars)
     * @param _bio     Short bio / tagline
     */
    function register(string calldata _handle, string calldata _bio) external {
        if (builders[msg.sender].exists)    revert AlreadyRegistered();
        if (bytes(_handle).length == 0)     revert EmptyHandle();
        if (bytes(_handle).length > 32)     revert HandleTooLong();

        builders[msg.sender] = Builder({
            handle:       _handle,
            bio:          _bio,
            reputation:   1,          // start with 1 for showing up
            registeredAt: block.timestamp,
            exists:       true
        });

        builderCount++;
        emit BuilderRegistered(msg.sender, _handle, block.timestamp);
    }

    // ─────────────────────────────────────────────
    //  Projects
    // ─────────────────────────────────────────────

    /**
     * @notice Submit a project to the registry.
     * @param _name        Project name
     * @param _description Short description
     * @param _repoUrl     Public repo / source URL
     * @param _deployedUrl Live URL or deployed contract address
     */
    function createProject(
        string calldata _name,
        string calldata _description,
        string calldata _repoUrl,
        string calldata _deployedUrl
    ) external returns (uint256 projectId) {
        if (!builders[msg.sender].exists) revert NotRegistered();

        projectId = ++projectCount;

        projects[projectId] = Project({
            id:          projectId,
            owner:       msg.sender,
            name:        _name,
            description: _description,
            repoUrl:     _repoUrl,
            deployedUrl: _deployedUrl,
            stars:       0,
            createdAt:   block.timestamp,
            exists:      true
        });

        builderProjects[msg.sender].push(projectId);

        // Creating a project earns reputation
        _addReputation(msg.sender, 5);

        emit ProjectCreated(projectId, msg.sender, _name);
    }

    // ─────────────────────────────────────────────
    //  Social layer
    // ─────────────────────────────────────────────

    /**
     * @notice Star a project you like. Each builder can star once.
     *         The project owner earns +2 reputation per star.
     */
    function starProject(uint256 _projectId) external {
        if (!builders[msg.sender].exists)     revert NotRegistered();
        if (!projects[_projectId].exists)     revert ProjectNotFound();
        if (projects[_projectId].owner == msg.sender) revert CannotStarOwnProject();
        if (hasStarred[_projectId][msg.sender])       revert AlreadyStarred();

        hasStarred[_projectId][msg.sender] = true;
        projects[_projectId].stars++;

        _addReputation(projects[_projectId].owner, 2);

        emit ProjectStarred(_projectId, msg.sender);
    }

    /**
     * @notice Endorse another builder. Each address can endorse once per person.
     *         Endorsed builder earns +10 reputation.
     */
    function endorse(address _builder) external {
        if (!builders[msg.sender].exists)  revert NotRegistered();
        if (!builders[_builder].exists)    revert NotRegistered();
        if (_builder == msg.sender)        revert CannotEndorseSelf();
        if (hasEndorsed[msg.sender][_builder]) revert AlreadyEndorsed();

        hasEndorsed[msg.sender][_builder] = true;
        _addReputation(_builder, 10);

        emit BuilderEndorsed(msg.sender, _builder, builders[_builder].reputation);
    }

    // ─────────────────────────────────────────────
    //  Views
    // ─────────────────────────────────────────────

    /** @notice Returns a human-readable tier for a builder's reputation */
    function reputationTier(address _builder) external view returns (string memory) {
        uint256 rep = builders[_builder].reputation;
        if (rep >= REP_LEGEND)      return "Legend";
        if (rep >= REP_ARCHITECT)   return "Architect";
        if (rep >= REP_BUILDER)     return "Builder";
        if (rep >= REP_APPRENTICE)  return "Apprentice";
        return "Newcomer";
    }

    /** @notice Returns all project IDs for a builder */
    function getBuilderProjects(address _builder) external view returns (uint256[] memory) {
        return builderProjects[_builder];
    }

    // ─────────────────────────────────────────────
    //  Internal
    // ─────────────────────────────────────────────

    function _addReputation(address _builder, uint256 _amount) internal {
        uint256 before = builders[_builder].reputation;
        builders[_builder].reputation += _amount;
        uint256 after_ = builders[_builder].reputation;

        // Emit milestone events when crossing thresholds
        if (before < REP_APPRENTICE && after_ >= REP_APPRENTICE)
            emit MilestoneReached(_builder, after_, "Apprentice");
        else if (before < REP_BUILDER && after_ >= REP_BUILDER)
            emit MilestoneReached(_builder, after_, "Builder");
        else if (before < REP_ARCHITECT && after_ >= REP_ARCHITECT)
            emit MilestoneReached(_builder, after_, "Architect");
        else if (before < REP_LEGEND && after_ >= REP_LEGEND)
            emit MilestoneReached(_builder, after_, "Legend");
    }
}
