<?php

/**
 * -------------------------------------------------------------------------
 * ActualTime plugin for GLPI
 * Copyright (C) 2018-2026 by the TICGAL Team.
 * https://www.tic.gal/
 * -------------------------------------------------------------------------
 * LICENSE
 * This file is part of the ActualTime plugin.
 * ActualTime plugin is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 3 of the License, or
 * (at your option) any later version.
 * ActualTime plugin is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 * You should have received a copy of the GNU General Public License
 * along with ActualTime. If not, see <http://www.gnu.org/licenses/>.
 * -------------------------------------------------------------------------
 * @package   ActualTime
 * @author    the TICGAL team
 * @copyright Copyright (c) 2018-2026 TICGAL team
 * @license   AGPL License 3.0 or (at your option) any later version
 *            http://www.gnu.org/licenses/agpl-3.0-standalone.html
 * @link      https://www.tic.gal/
 * @since     2018
 * -------------------------------------------------------------------------
 */

namespace GlpiPlugin\Actualtime\Tests\Integration;

use DB;
use GlpiPlugin\Actualtime\Task;
use GlpiPlugin\Actualtime\Tests\ActualtimeTestCase;
use PHPUnit\Framework\Attributes\DataProvider;
use Session;

class DuplicatedTimersTest extends ActualtimeTestCase
{
    public function testCreateTimerRefusesASecondRunningTimer(): void
    {
        $user_id = (int) Session::getLoginUserID();
        [, $first] = $this->createTicketWithTask($user_id);
        [, $second] = $this->createTicketWithTask($user_id);

        $timer = Task::createTimer($this->timerInput($first, $user_id));
        $this->assertTrue($timer['created']);
        $this->assertGreaterThan(0, $timer['id']);

        // same task, and another task of the same user
        $refused = ['id' => 0, 'created' => false];
        $this->assertSame($refused, Task::createTimer($this->timerInput($first, $user_id)));
        $this->assertSame($refused, Task::createTimer($this->timerInput($second, $user_id)));
        $this->assertSame(1, $this->countOpenTimers('TicketTask', $first));
        $this->assertSame(0, $this->countOpenTimers('TicketTask', $second));
    }

    public function testCreateTimerWaitsForTheLockOfAnotherConnection(): void
    {
        $user_id = (int) Session::getLoginUserID();
        [, $task_id] = $this->createTicketWithTask($user_id);
        $locks = ['actualtime_user_' . $user_id, 'actualtime_TicketTask_' . $task_id];
        $other = new DB();

        foreach ($locks as $lock) {
            $this->assertTrue($other->getLock($lock));
            $timer = Task::createTimer($this->timerInput($task_id, $user_id));
            $this->assertFalse($timer['created'], "$lock ignored");
            $this->assertSame(0, $this->countOpenTimers('TicketTask', $task_id));
            $other->releaseLock($lock);
        }

        $this->assertTrue(Task::createTimer($this->timerInput($task_id, $user_id))['created']);
        foreach ($locks as $lock) {
            $this->assertTrue($other->getLock($lock), "$lock not released");
            $other->releaseLock($lock);
        }
        $other->close();
    }

    public function testRepeatedClientStartReturnsTheSameTimer(): void
    {
        $user_id = (int) Session::getLoginUserID();
        [, $task_id] = $this->createTicketWithTask($user_id);
        $input = $this->timerInput($task_id, $user_id, date('Y-m-d H:i:s', time() - 60))
            + ['override_begin' => date('Y-m-d H:i:s')];

        $timer = Task::createTimer($input);
        $this->assertTrue($timer['created']);
        $this->assertSame(['id' => $timer['id'], 'created' => false], Task::createTimer($input));

        // also when it arrives after the timer was closed
        Task::closeActiveTimers($task_id, 'TicketTask', Task::ANDROID);
        $this->assertSame(['id' => $timer['id'], 'created' => false], Task::createTimer($input));
        $this->assertSame(0, $this->countOpenTimers('TicketTask', $task_id));
        $this->assertCount(1, $this->getTimers('TicketTask', $task_id));
    }

    /**
     * @return array<string, array{string}>
     */
    public static function closeActions(): array
    {
        return ['pause' => ['pauseTimer'], 'stop' => ['stopTimer']];
    }

    #[DataProvider('closeActions')]
    public function testClosingDuplicatedTimersCountsTheTimeOnce(string $action): void
    {
        /** @var \DBmysql $DB */
        global $DB;

        $user_id = (int) Session::getLoginUserID();
        [, $task_id] = $this->createTicketWithTask($user_id);
        $input = $this->timerInput($task_id, $user_id, date('Y-m-d H:i:s', time() - 600));
        $DB->insert(Task::getTable(), $input);
        $DB->insert(Task::getTable(), $input);
        $this->assertSame(2, $this->countOpenTimers('TicketTask', $task_id));

        $result = Task::$action($task_id, 'TicketTask', Task::WEB);

        $this->assertSame('info', $result['type'], json_encode($result));
        $this->assertSame(0, $this->countOpenTimers('TicketTask', $task_id));
        $total = Task::totalEndTime($task_id, 'TicketTask');
        $this->assertGreaterThanOrEqual(600, $total);
        $this->assertLessThan(660, $total);
        $this->assertTrue(Task::checkUserFree($user_id));
    }

    /**
     * @return array<string, mixed>
     */
    private function timerInput(int $task_id, int $user_id, ?string $begin = null): array
    {
        return [
            'items_id'     => $task_id,
            'itemtype'     => 'TicketTask',
            'users_id'     => $user_id,
            'actual_begin' => $begin ?? date('Y-m-d H:i:s'),
            'origin_start' => Task::WEB,
        ];
    }
}
