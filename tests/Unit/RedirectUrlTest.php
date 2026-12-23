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

namespace GlpiPlugin\Actualtime\Tests\Unit;

use Change;
use PluginActualtimeTask;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Problem;
use Project;
use Ticket;

/**
 * Regression: the timer popup/messages must link through the core redirect
 * (index.php?redirect=<itemtype>_<id>), not the standard front/<itemtype>.form.php URL.
 */
class RedirectUrlTest extends TestCase
{
    public static function itemProvider(): iterable
    {
        yield 'ticket'  => [new Ticket(), 50016, 'ticket_50016'];
        yield 'change'  => [new Change(), 7, 'change_7'];
        yield 'problem' => [new Problem(), 3, 'problem_3'];
        yield 'project' => [new Project(), 12, 'project_12'];
    }

    #[DataProvider('itemProvider')]
    public function testLinkIsARedirect($item, int $id, string $expected): void
    {
        global $CFG_GLPI;

        $url = PluginActualtimeTask::getRedirectURL($item, $id);

        $this->assertSame($CFG_GLPI['url_base'] . '/index.php?redirect=' . $expected . '&noAUTO=1', $url);
        $this->assertStringNotContainsString('.form.php', $url);
    }
}
