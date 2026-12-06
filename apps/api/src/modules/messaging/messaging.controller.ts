import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Actor } from '../../common/auth/actor';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import {
  CreateConversationDto,
  MarkNotificationsReadDto,
  SendMessageDto,
} from './dto/messaging.dto';
import { MessagingService } from './messaging.service';
import { NotificationsService } from './notifications.service';

@ApiTags('messaging')
@Controller()
export class MessagingController {
  constructor(
    private readonly messaging: MessagingService,
    private readonly notifications: NotificationsService,
  ) {}

  @Post('conversations')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Create or return an existing conversation for a subject.' })
  async createConversation(@CurrentActor() actor: Actor, @Body() dto: CreateConversationDto) {
    return { data: await this.messaging.createOrGetConversation(actor, dto) };
  }

  @Get('inbox')
  @ApiOperation({ summary: 'List caller conversations, notifications, and unread counts.' })
  async getInbox(@CurrentActor() actor: Actor) {
    return { data: await this.messaging.getInbox(actor) };
  }

  @Get('inbox/:conversationId')
  @ApiOperation({ summary: 'Read a conversation thread and mark incoming messages read.' })
  async getConversation(
    @CurrentActor() actor: Actor,
    @Param('conversationId') conversationId: string,
  ) {
    return { data: await this.messaging.getConversation(actor, conversationId) };
  }

  @Post('inbox/:conversationId/messages')
  @ApiOperation({ summary: 'Send a text message in a conversation (max 2000 chars).' })
  async sendMessage(
    @CurrentActor() actor: Actor,
    @Param('conversationId') conversationId: string,
    @Body() dto: SendMessageDto,
  ) {
    return { data: await this.messaging.sendMessage(actor, conversationId, dto) };
  }

  @Post('notifications/read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark specific or all caller notifications as read.' })
  async markNotificationsRead(@CurrentActor() actor: Actor, @Body() dto: MarkNotificationsReadDto) {
    return { data: await this.notifications.markRead(actor.id, dto) };
  }
}
